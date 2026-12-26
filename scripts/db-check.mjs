// Database guarantees, checked on throwaway demo copies: node --env-file=.env.local scripts/db-check.mjs
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret, SUPABASE_PUBLISHABLE_KEY: publicKey } = process.env;
const server = createClient(url, secret, { auth: { persistSession: false } });
const visitor = createClient(url, publicKey, { auth: { persistSession: false } });
let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
const seed = async () => (await server.rpc("seed_demo")).data;
const count = async (demo, table) =>
  (await server.from(table).select("*", { count: "exact", head: true }).eq("demo_id", demo)).count;

const [a, b] = [await seed(), await seed()];
try {
  const { data: slot } = await server.from("slots").select("*").eq("demo_id", a).eq("doctor_id", "lacsaron")
    .gt("starts_at", new Date().toISOString()).limit(1).single();
  const booking = { demo_id: a, patient_id: "ana", doctor_id: slot.doctor_id, slot_id: slot.id };
  check("first booking of a time is accepted", !(await server.from("appointments").insert(booking)).error);
  const second = await server.from("appointments").insert({ ...booking, patient_id: "ben" });
  check("second booking of the same time is refused", second.error?.code === "23505");

  await server.rpc("seed_demo", { p_demo: a });
  check("reset restores its own copy", (await count(a, "appointments")) === 3);
  check("reset leaves other copies alone", (await count(b, "referrals")) === 5);

  for (const table of ["doctors", "patients", "demos", "slots", "referrals", "appointments", "blockers", "share_links"]) {
    const read = await visitor.from(table).select("*").limit(1);
    check(`public key cannot read ${table}`, Boolean(read.error) || read.data.length === 0);
  }
  check("public key cannot insert", Boolean((await visitor.from("demos").insert({})).error));
  check("public key cannot run seed_demo", Boolean((await visitor.rpc("seed_demo")).error));
} finally {
  await server.from("demos").delete().in("id", [a, b]);
}
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
