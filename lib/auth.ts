import "server-only";
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { promisify } from "node:util";
import { DEMO_ACCOUNTS, HOME } from "./accounts";
import { db } from "./db";
import { findDemo, rememberDemo } from "./demo";
import type { Role, User } from "./types";

// Sign-in: a random token in an httpOnly cookie, its hash in the database, passwords stored as scrypt hashes.
const SESSION = "dk_session";
const DAYS = 14;
const hashSession = (token: string) => createHash("sha256").update(token).digest("hex");
const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

export async function checkPassword(email: string, password: string): Promise<string | null> {
  const { data, error } = await db().from("accounts").select("id, password_hash")
    .eq("email", email.trim().toLowerCase()).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const [salt, stored] = data.password_hash.split(":");
  const expected = Buffer.from(stored, "hex");
  const actual = await derive(password, Buffer.from(salt, "hex"), expected.length);
  return timingSafeEqual(actual, expected) ? data.id : null;
}

const CODE_MINUTES = 5;
const hashCode = (accountId: string, code: string) => createHash("sha256").update(`${accountId}:${code}`).digest("hex");

/**
 * A one-time code for a patient's mobile number. Nothing is texted in this demo, so the code is handed back
 * to be shown on screen; a real deployment would send it by SMS and never return it.
 */
export async function createCode(phone: string): Promise<string | null> {
  const { data } = await db().from("accounts").select("id").eq("phone", phone).maybeSingle();
  if (!data) return null;
  const code = String(randomInt(100_000, 1_000_000));
  const { error } = await db().from("otp_codes").upsert({
    account_id: data.id, code_hash: hashCode(data.id, code), attempts: 0,
    expires_at: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString(),
  });
  if (error) throw new Error(error.message);
  return code;
}

/** Returns the account id if the code is right, unexpired and not already guessed at five times. */
export async function checkCode(phone: string, code: string): Promise<string | null> {
  const { data: account } = await db().from("accounts").select("id").eq("phone", phone).maybeSingle();
  if (!account) return null;
  const { data: row } = await db().from("otp_codes").select("*").eq("account_id", account.id).maybeSingle();
  if (!row || row.attempts >= 5 || new Date(row.expires_at) <= new Date()) return null;
  if (row.code_hash !== hashCode(account.id, code)) {
    await db().from("otp_codes").update({ attempts: row.attempts + 1 }).eq("account_id", account.id);
    return null;
  }
  await db().from("otp_codes").delete().eq("account_id", account.id);
  return account.id;
}

/** Signs this browser in, and gives it a private copy of the sample data if it has none yet. */
export async function startSession(accountId: string) {
  const jar = await cookies();
  await endSession();
  await db().from("sessions").delete().lt("expires_at", new Date().toISOString());
  const token = randomBytes(32).toString("base64url");
  const { error } = await db().from("sessions").insert({
    token_hash: hashSession(token),
    account_id: accountId,
    expires_at: new Date(Date.now() + DAYS * 86_400_000).toISOString(),
  });
  if (error) throw new Error(error.message);
  jar.set(SESSION, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DAYS * 86_400,
  });

  const existing = jar.get("dk_demo")?.value;
  if (!existing || !(await findDemo(existing))) {
    const seeded = await db().rpc("seed_demo");
    if (seeded.error) throw new Error(seeded.error.message);
    await rememberDemo(seeded.data);
  }
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION)?.value;
  if (!token) return;
  await db().from("sessions").delete().eq("token_hash", hashSession(token));
  jar.delete(SESSION);
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return null;
  const { data, error } = await db().from("sessions").select("expires_at, accounts(id, email, role, phone)")
    .eq("token_hash", hashSession(token)).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || new Date(data.expires_at) <= new Date()) return null;
  const account = data.accounts as unknown as { id: string; email: string; role: string; phone: string | null } | null;
  if (!account) return null;
  // The database still tells referrers and specialists apart; in the app every one of them is a doctor.
  const role: Role = account.role === "patient" ? "patient" : "doctor";
  return { ...account, role, name: DEMO_ACCOUNTS.find((a) => a.id === account.id)?.name ?? account.email };
});

/** For pages: sends signed-out visitors to the sign-in screen and wrong roles to their own home. */
export async function requireUser(role?: Role): Promise<{ user: User; demo: string }> {
  const user = await currentUser();
  const value = (await cookies()).get("dk_demo")?.value;
  const demo = value ? await findDemo(value) : null;
  if (!user || !demo) redirect("/");
  if (role && user.role !== role) redirect(HOME[user.role]);
  return { user, demo };
}
