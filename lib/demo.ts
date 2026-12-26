import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

// Each visitor gets a private copy of the sample data, remembered in this cookie.
const COOKIE = "dk_demo";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

export async function findDemo(id: string): Promise<string | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await db().from("demos").select("id").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}

export async function currentDemo(): Promise<string | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  return value ? findDemo(value) : null;
}

export async function requireDemo(): Promise<string> {
  return (await currentDemo()) ?? redirect("/");
}

export async function rememberDemo(id: string) {
  (await cookies()).set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}
