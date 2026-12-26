import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import { findDemo } from "./demo";

// Visitors who haven't signed in browse one shared, read-only copy of the sample data.
export const PUBLIC_DEMO = "00000000-0000-4000-8000-000000000001";
const STALE_AFTER = 12 * 3_600_000;

export async function publicDemo(): Promise<string> {
  const own = (await cookies()).get("dk_demo")?.value;
  if (own && own !== PUBLIC_DEMO && (await findDemo(own))) return own;
  const { data } = await db().from("demos").select("created_at").eq("id", PUBLIC_DEMO).maybeSingle();
  // Open times are dated from the day of seeding, so refresh it now and then. If two visits race, one wins.
  if (!data || Date.now() - Date.parse(data.created_at) > STALE_AFTER) await db().rpc("seed_demo", { p_demo: PUBLIC_DEMO });
  return PUBLIC_DEMO;
}
