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

  const removal = await server.from("slots").delete().eq("id", slot.id);
  check("a booked time cannot be removed", removal.error?.code === "23503");

  await server.rpc("seed_demo", { p_demo: a });
  check("reset restores its own copy", (await count(a, "appointments")) === 3);
  check("reset leaves other copies alone", (await count(b, "referrals")) === 5);

  for (const table of ["doctors", "patients", "demos", "slots", "referrals", "appointments", "blockers", "share_links", "hospitals", "payments", "otp_codes", "signup_codes", "messages", "message_reads", "accounts",
    "sessions", "events", "notifications", "doctor_profiles"]) {
    const read = await visitor.from(table).select("*").limit(1);
    check(`public key cannot read ${table}`, Boolean(read.error) || read.data.length === 0);
  }
  check("public key cannot insert", Boolean((await visitor.from("demos").insert({})).error));
  check("public key cannot run seed_demo", Boolean((await visitor.rpc("seed_demo")).error));

  const { data: free } = await server.from("slots").select("*").eq("demo_id", b).eq("is_online", true)
    .gt("starts_at", new Date().toISOString()).limit(1).single();
  const paid = await server.rpc("book_visit", {
    p_demo: b, p_patient: "ben", p_doctor: free.doctor_id, p_slot: free.id, p_referral: null, p_note: "", p_amount: 900,
  });
  const refund = await server.rpc("cancel_visit", { p_demo: b, p_visit: paid.data });
  const { data: payment } = await server.from("payments").select("refunded_at").eq("appointment_id", paid.data).single();
  check("cancelling a paid visit refunds it", refund.data === 900 && Boolean(payment?.refunded_at));
  check("a visit can't be cancelled twice", (await server.rpc("cancel_visit", { p_demo: b, p_visit: paid.data })).data === null);
  check("public key cannot book", Boolean((await visitor.rpc("cancel_visit", { p_demo: b, p_visit: paid.data })).error));
} finally {
  await server.from("demos").delete().in("id", [a, b]);
}
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
