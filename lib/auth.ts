import "server-only";
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { promisify } from "node:util";
import { DEMO_ACCOUNTS, HOME } from "./accounts";
import { db } from "./db";
import { findDemo, isUuid, rememberDemo } from "./demo";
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
/** The account with this number: a sample one, or one signed up in this browser's demo copy. */
export async function accountByPhone(phone: string): Promise<{ id: string } | null> {
  const demo = (await cookies()).get("dk_demo")?.value;
  const found = db().from("accounts").select("id").eq("phone", phone);
  const { data } = await (isUuid(demo) ? found.or(`demo_id.is.null,demo_id.eq.${demo}`) : found.is("demo_id", null)).limit(1);
  return data?.[0] ?? null;
}

export async function createCode(phone: string): Promise<string | null> {
  const data = await accountByPhone(phone);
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
  const account = await accountByPhone(phone);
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

/** This browser's own demo copy, made if it has none. */
export async function ensureDemo(): Promise<string> {
  const existing = (await cookies()).get("dk_demo")?.value;
  const found = existing ? await findDemo(existing) : null;
  if (found) return found;
  const seeded = await db().rpc("seed_demo");
  if (seeded.error) throw new Error(seeded.error.message);
  await rememberDemo(seeded.data);
  return seeded.data;
}

const signupHash = (demo: string, phone: string, code: string) => createHash("sha256").update(`${demo}:${phone}:${code}`).digest("hex");

export async function createSignupCode(demo: string, phone: string): Promise<string> {
  const code = String(randomInt(100_000, 1_000_000));
  const { error } = await db().from("signup_codes").upsert({
    demo_id: demo, phone, code_hash: signupHash(demo, phone, code), attempts: 0,
    expires_at: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString(),
  });
  if (error) throw new Error(error.message);
  return code;
}

export async function checkSignupCode(demo: string, phone: string, code: string): Promise<boolean> {
  const { data: row } = await db().from("signup_codes").select("*").eq("demo_id", demo).eq("phone", phone).maybeSingle();
  if (!row || row.attempts >= 5 || new Date(row.expires_at) <= new Date()) return false;
  if (row.code_hash !== signupHash(demo, phone, code)) {
    await db().from("signup_codes").update({ attempts: row.attempts + 1 }).eq("demo_id", demo).eq("phone", phone);
    return false;
  }
  await db().from("signup_codes").delete().eq("demo_id", demo).eq("phone", phone);
  return true;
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

  await ensureDemo();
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
  const { data, error } = await db().from("sessions").select("expires_at, accounts(id, email, role, phone, demo_id)")
    .eq("token_hash", hashSession(token)).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || new Date(data.expires_at) <= new Date()) return null;
  const account = data.accounts as unknown as { id: string; email: string | null; role: string; phone: string | null; demo_id: string | null } | null;
  if (!account) return null;
  // The database still tells referrers and specialists apart; in the app every one of them is a doctor.
  const role: Role = account.role === "patient" ? "patient" : "doctor";
  let name = DEMO_ACCOUNTS.find((a) => a.id === account.id)?.name;
  if (!name) {
    // Someone who signed up: only valid in the demo copy they signed up in.
    if (account.demo_id !== (await cookies()).get("dk_demo")?.value) return null;
    name = (await db().from("patients").select("name").eq("id", account.id).maybeSingle()).data?.name ?? "Patient";
  }
  return { id: account.id, email: account.email, phone: account.phone, role, name: name! };
});

/** For pages: sends signed-out visitors to the sign-in screen and wrong roles to their own home. */
export async function requireUser(role?: Role): Promise<{ user: User; demo: string }> {
  const user = await currentUser();
  const value = (await cookies()).get("dk_demo")?.value;
  const demo = value ? await findDemo(value) : null;
  if (!user || !demo) redirect("/signin");
  if (role && user.role !== role) redirect(HOME[user.role]);
  return { user, demo };
}
