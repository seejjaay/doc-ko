"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentDemo, isUuid, rememberDemo } from "@/lib/demo";
import { loadDemo, toLink } from "@/lib/queries";
import { BLOCKERS, cleanFields, linkState, statusOf } from "@/lib/rules";
import type { Urgency } from "@/lib/types";

// Server actions are public endpoints: every input is checked and every query is scoped to one demo copy.

export type Result = { ok: boolean; message: string; href?: string; token?: string };

const fail = (message: string): Result => ({ ok: false, message });
const GONE = "That demo session has ended. Go back to the start page to get a new one.";
const SAVE_FAILED = "That didn't save. Try again.";

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

function done(result: Omit<Result, "ok">): Result {
  revalidatePath("/", "layout");
  return { ok: true, ...result };
}

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function enter(role: "patient" | "doctor" | "specialist") {
  if (!["patient", "doctor", "specialist"].includes(role)) redirect("/");
  if (!(await currentDemo())) {
    const { data, error } = await db().rpc("seed_demo");
    if (error) throw new Error(error.message);
    await rememberDemo(data);
  }
  redirect(`/${role}`);
}

export async function resetDemo(): Promise<Result> {
  const demo = await currentDemo();
  if (!demo) return fail(GONE);
  const { error } = await db().rpc("seed_demo", { p_demo: demo });
  return error ? fail(SAVE_FAILED) : done({ message: "Demo data reset" });
}

export async function createReferral(input: {
  patientId: string;
  specialty: string;
  reason: string;
  urgency: string;
  recommendedDoctorId: string;
  onlineAllowed: boolean;
}): Promise<Result> {
  const demo = await currentDemo();
  if (!demo) return fail(GONE);
  const world = await loadDemo(demo);
  const patient = world.patient(input.patientId);
  const specialists = world.doctors.filter((d) => d.role === "specialist" && d.specialty === input.specialty);
  const referrer = world.doctors.find((d) => d.role === "referrer");
  const reason = text(input.reason, 500);

  if (!patient || !referrer) return fail("Choose a patient.");
  if (!specialists.length) return fail("Choose a specialty.");
  if (!reason) return fail("Write a reason for the referral, up to 500 characters.");
  if (!["routine", "soon", "urgent"].includes(input.urgency)) return fail("Choose how urgent this is.");
  if (input.recommendedDoctorId && !specialists.some((d) => d.id === input.recommendedDoctorId))
    return fail("That specialist is not in this specialty.");
  if (world.referrals.length >= 50) return fail("This demo copy is full. Reset the demo data to continue.");

  const { data, error } = await db()
    .from("referrals")
    .insert({
      demo_id: demo, patient_id: patient.id, referrer_id: referrer.id, specialty: input.specialty, reason,
      urgency: input.urgency as Urgency, recommended_doctor_id: input.recommendedDoctorId || null,
      online_allowed: Boolean(input.onlineAllowed),
    })
    .select("id")
    .single();
  if (error) return fail(SAVE_FAILED);
  return done({ message: `Referral sent to ${patient.name}`, href: `/doctor/${data.id}` });
}

export async function bookAppointment(input: {
  referralId: string | null;
  patientId: string;
  slotId: string;
  fields: string[];
  visitReason?: string;
}): Promise<Result> {
  const demo = await currentDemo();
  if (!demo) return fail(GONE);
  const world = await loadDemo(demo);
  const referral = input.referralId ? world.referrals.find((r) => r.id === input.referralId) : null;
  if (referral === undefined) return fail("That referral no longer exists.");
  if (referral && statusOf(referral) !== "to_book") return fail("This referral is already booked.");

  const patient = world.patient(referral ? referral.patientId : input.patientId);
  if (!patient) return fail("Choose a patient.");

  const slot = world.open(referral ? referral.onlineAllowed : true).find((s) => s.id === input.slotId);
  const doctor = world.doctor(slot?.doctorId ?? null);
  if (!slot || !doctor || doctor.role !== "specialist") return fail("That time is no longer open. Pick another.");
  if (referral && doctor.specialty !== referral.specialty) return fail("That doctor is in a different specialty.");
  if (world.appointments.length >= 50) return fail("This demo copy is full. Reset the demo data to continue.");

  const visitReason = referral ? "" : (text(input.visitReason, 500) ?? "");
  const { error } = await db().from("appointments").insert({
    demo_id: demo, patient_id: patient.id, doctor_id: doctor.id, slot_id: slot.id,
    referral_id: referral?.id ?? null, approved_fields: cleanFields(input.fields), visit_reason: visitReason,
  });
  // 23505: unique violation, so someone else took the slot or the referral was just booked.
  if (error) return fail(error.code === "23505" ? "That time was just taken. Pick another." : SAVE_FAILED);

  // An in-network booking closes any outside-doctor link.
  if (referral) {
    await db().from("share_links").update({ revoked_at: new Date().toISOString() })
      .eq("demo_id", demo).eq("referral_id", referral.id).is("revoked_at", null).is("replied_at", null);
  }
  return done({
    message: `Booked with ${doctor.name}`,
    href: referral ? `/patient/${referral.id}` : `/patient?as=${patient.id}`,
  });
}

async function openReferral(referralId: string) {
  const demo = await currentDemo();
  if (!demo || !isUuid(referralId)) return null;
  const world = await loadDemo(demo);
  const referral = world.referrals.find((r) => r.id === referralId);
  return referral ? { demo, world, referral } : null;
}

export async function setBlocker(referralId: string, reason: string): Promise<Result> {
  const found = await openReferral(referralId);
  if (!found) return fail(GONE);
  if (!BLOCKERS.some((b) => b.id === reason)) return fail("Choose one of the reasons.");
  if (statusOf(found.referral) !== "to_book") return fail("This referral is already booked.");
  const { error } = await db().from("blockers")
    .upsert({ referral_id: referralId, demo_id: found.demo, reason }, { onConflict: "referral_id" });
  if (error) return fail(SAVE_FAILED);
  const referrer = found.world.doctor(found.referral.referrerId);
  return done({ message: `${referrer?.name ?? "Your doctor"} can see what's in the way` });
}

export async function askQuestion(referralId: string, question: string): Promise<Result> {
  const found = await openReferral(referralId);
  if (!found) return fail(GONE);
  const value = text(question, 500);
  if (!value) return fail("Write your question, up to 500 characters.");
  const { error } = await db().from("blockers").upsert(
    { referral_id: referralId, demo_id: found.demo, reason: "nervous", question: value, answer: null },
    { onConflict: "referral_id" },
  );
  if (error) return fail(SAVE_FAILED);
  return done({ message: "Question sent to your doctor" });
}

export async function answerQuestion(referralId: string, answer: string): Promise<Result> {
  const found = await openReferral(referralId);
  if (!found?.referral.blocker?.question) return fail("There is no question to answer.");
  const value = text(answer, 500);
  if (!value) return fail("Write your answer, up to 500 characters.");
  const { error } = await db().from("blockers").update({ answer: value })
    .eq("demo_id", found.demo).eq("referral_id", referralId);
  return error ? fail(SAVE_FAILED) : done({ message: "Answer sent to the patient" });
}

export async function markSeen(appointmentId: string): Promise<Result> {
  const demo = await currentDemo();
  if (!demo || !isUuid(appointmentId)) return fail(GONE);
  const { data, error } = await db().from("appointments").update({ seen_at: new Date().toISOString() })
    .eq("demo_id", demo).eq("id", appointmentId).is("seen_at", null).select("id");
  if (error || !data?.length) return fail("This visit is already marked as seen.");
  return done({ message: "Marked as seen" });
}

export async function sendNote(appointmentId: string, note: string): Promise<Result> {
  const demo = await currentDemo();
  if (!demo || !isUuid(appointmentId)) return fail(GONE);
  const value = text(note, 1000);
  if (!value) return fail("Write a note, up to 1,000 characters.");
  const { data, error } = await db().from("appointments")
    .update({ note: value, note_at: new Date().toISOString() })
    .eq("demo_id", demo).eq("id", appointmentId).not("seen_at", "is", null).not("referral_id", "is", null)
    .is("note", null).select("id");
  if (error || !data?.length) return fail("A note can be sent once, after the visit is marked as seen.");
  return done({ message: "Note sent to the referring doctor" });
}

export async function createShareLink(referralId: string, fields: string[]): Promise<Result> {
  const found = await openReferral(referralId);
  if (!found) return fail(GONE);
  if (statusOf(found.referral) !== "to_book") return fail("This referral is already booked.");
  if (found.referral.links.length >= 10) return fail("Too many links for this referral. Reset the demo data.");

  // Only one live link per referral: a new one replaces the old.
  await db().from("share_links").update({ revoked_at: new Date().toISOString() })
    .eq("demo_id", found.demo).eq("referral_id", referralId).is("revoked_at", null).is("replied_at", null);

  const token = randomBytes(32).toString("base64url");
  const { error } = await db().from("share_links").insert({
    demo_id: found.demo, referral_id: referralId, token_hash: hash(token), approved_fields: cleanFields(fields),
    expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  });
  if (error) return fail(SAVE_FAILED);
  return done({ message: "Secure link created", token });
}

export async function revokeShareLink(linkId: string): Promise<Result> {
  const demo = await currentDemo();
  if (!demo || !isUuid(linkId)) return fail(GONE);
  const { error } = await db().from("share_links").update({ revoked_at: new Date().toISOString() })
    .eq("demo_id", demo).eq("id", linkId).is("revoked_at", null);
  return error ? fail(SAVE_FAILED) : done({ message: "Link revoked" });
}

/** Public: the outside doctor has no account, only the link. One reply per link. */
export async function replyToLink(token: string, name: string, reply: string): Promise<Result> {
  const who = text(name, 80);
  const note = text(reply, 1000);
  if (!who || !note) return fail("Add your name and a reply.");
  if (typeof token !== "string" || token.length > 100) return fail("This link is not valid.");
  const { data: row } = await db().from("share_links").select("*").eq("token_hash", hash(token)).maybeSingle();
  if (!row || linkState(toLink(row), new Date()) !== "active") return fail("This link no longer accepts replies.");
  const { data, error } = await db().from("share_links")
    .update({ reply_name: who, reply: note, replied_at: new Date().toISOString() })
    .eq("id", row.id).is("replied_at", null).is("revoked_at", null).select("id");
  if (error || !data?.length) return fail("This link no longer accepts replies.");
  return done({ message: "Reply sent" });
}
