"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_ACCOUNTS, HOME } from "@/lib/accounts";
import { checkPassword, currentUser, endSession, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { findDemo, isUuid } from "@/lib/demo";
import { when } from "@/lib/format";
import { hashToken, loadDemo, toLink } from "@/lib/queries";
import { BLOCKER_LABEL, BLOCKERS, canRefer, cleanFields, linkState, statusOf } from "@/lib/rules";
import type { Appointment, BlockerReason, Role, Urgency } from "@/lib/types";

// Server actions are public endpoints. Each one checks who is signed in, reads only what that person owns,
// and validates everything the browser sent.

export type Result = { ok: boolean; message: string; href?: string; token?: string };

const fail = (message: string): Result => ({ ok: false, message });
const SIGNED_OUT = "You've been signed out. Sign in again to continue.";
const SAVE_FAILED = "That didn't save. Try again.";
const MISSING = "That record isn't available any more.";

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

function done(result: Omit<Result, "ok">): Result {
  revalidatePath("/", "layout");
  return { ok: true, ...result };
}

async function actor(role: Role) {
  const user = await currentUser();
  const value = (await cookies()).get("dk_demo")?.value;
  const demo = value ? await findDemo(value) : null;
  if (!user || !demo || user.role !== role) return null;
  return { user, demo, world: await loadDemo(demo, user) };
}

type Target = { referralId?: string | null; appointmentId?: string | null };

/** Adds a line to the history and, optionally, tells the people concerned. Never include health details. */
async function record(demo: string, target: Target, message: string, tell: (string | undefined | null)[] = [], notice = message) {
  const ids = { referral_id: target.referralId ?? null, appointment_id: target.appointmentId ?? null };
  const people = tell.filter((id): id is string => Boolean(id));
  await Promise.all([
    db().from("events").insert({ demo_id: demo, ...ids, message: message.slice(0, 700) }),
    people.length &&
      db().from("notifications")
        .insert(people.map((account_id) => ({ demo_id: demo, account_id, ...ids, message: notice.slice(0, 700) }))),
  ]);
}

// --- Signing in ---

export async function signIn(email: string, password: string): Promise<Result> {
  if (typeof email !== "string" || typeof password !== "string" || email.length > 120 || password.length > 120)
    return fail("Enter your email and password.");
  const id = await checkPassword(email, password);
  const account = DEMO_ACCOUNTS.find((a) => a.id === id);
  if (!account) return fail("That email and password don't match a demo account.");
  await startSession(account.id);
  return done({ message: `Signed in as ${account.name}`, href: HOME[account.role] });
}

/** One-tap sign-in for the public demo accounts, also used to switch between them. */
export async function signInAs(accountId: string) {
  const account = DEMO_ACCOUNTS.find((a) => a.id === accountId);
  if (!account) redirect("/");
  await startSession(account.id);
  redirect(HOME[account.role]);
}

export async function signOut() {
  await endSession();
  redirect("/");
}

export async function resetDemo(): Promise<Result> {
  const user = await currentUser();
  const value = (await cookies()).get("dk_demo")?.value;
  const demo = value ? await findDemo(value) : null;
  if (!user || !demo) return fail(SIGNED_OUT);
  const { error } = await db().rpc("seed_demo", { p_demo: demo });
  return error ? fail(SAVE_FAILED) : done({ message: "Demo data reset" });
}

export async function openNotice(id: string) {
  const user = await currentUser();
  const value = (await cookies()).get("dk_demo")?.value;
  if (!user || !value || !isUuid(value) || !isUuid(id)) redirect("/");
  const { data } = await db().from("notifications").select("referral_id, appointment_id, read_at")
    .eq("demo_id", value).eq("account_id", user.id).eq("id", id).maybeSingle();
  if (!data) redirect("/inbox");
  if (!data.read_at) await db().from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/", "layout");
  const { referral_id: referral, appointment_id: visit } = data;
  if (user.role === "patient") {
    if (referral) redirect(`/patient/${referral}`);
    redirect(visit ? `/patient/visits/${visit}` : "/patient");
  }
  // A doctor gets the visit if it is with them, otherwise the referral they sent.
  if (visit) {
    const found = await db().from("appointments").select("doctor_id").eq("demo_id", value).eq("id", visit).maybeSingle();
    if (found.data?.doctor_id === user.id) redirect(`/doctor/visits/${visit}`);
  }
  redirect(referral ? `/doctor/referrals/${referral}` : "/doctor");
}

export async function markAllRead(): Promise<Result> {
  const user = await currentUser();
  const value = (await cookies()).get("dk_demo")?.value;
  if (!user || !value || !isUuid(value)) return fail(SIGNED_OUT);
  const { error } = await db().from("notifications").update({ read_at: new Date().toISOString() })
    .eq("demo_id", value).eq("account_id", user.id).is("read_at", null);
  return error ? fail(SAVE_FAILED) : done({ message: "Marked all as read" });
}

// --- Doctor: referring ---

export async function createReferral(input: {
  patientId: string;
  specialty: string;
  reason: string;
  urgency: string;
  recommendedDoctorId: string;
  onlineAllowed: boolean;
}): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const { user, demo, world } = who;
  const patient = world.patient(input.patientId);
  // Never yourself.
  const specialists = world.doctors.filter((d) => d.id !== user.id && d.specialty === input.specialty);
  const reason = text(input.reason, 500);

  if (!patient) return fail("Choose a patient.");
  if (!canRefer(user.id, patient, world.appointments)) return fail("You can refer only your own patients.");
  if (!specialists.length) return fail("Choose a specialty.");
  if (!reason) return fail("Write a reason for the referral, up to 500 characters.");
  if (!["routine", "soon", "urgent"].includes(input.urgency)) return fail("Choose how urgent this is.");
  if (input.recommendedDoctorId && !specialists.some((d) => d.id === input.recommendedDoctorId))
    return fail("That specialist is not in this specialty.");
  if (world.referrals.length >= 50) return fail("This demo copy is full. Reset the demo data to continue.");

  const { data, error } = await db().from("referrals").insert({
    demo_id: demo, patient_id: patient.id, referrer_id: user.id, specialty: input.specialty, reason,
    urgency: input.urgency as Urgency, recommended_doctor_id: input.recommendedDoctorId || null,
    online_allowed: Boolean(input.onlineAllowed),
  }).select("id").single();
  if (error) return fail(SAVE_FAILED);

  await record(demo, { referralId: data.id }, `${user.name} sent the referral.`, [patient.id],
    `${user.name} referred you to ${input.specialty.toLowerCase()}.`);
  return done({ message: `Referral sent to ${patient.name}`, href: `/doctor/referrals/${data.id}` });
}

export async function answerQuestion(referralId: string, answer: string): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const referral = who.world.referrals.find((r) => r.id === referralId);
  if (!referral?.blocker?.question) return fail("There is no question to answer.");
  const value = text(answer, 500);
  if (!value) return fail("Write your answer, up to 500 characters.");
  const { error } = await db().from("blockers").update({ answer: value })
    .eq("demo_id", who.demo).eq("referral_id", referral.id);
  if (error) return fail(SAVE_FAILED);
  await record(who.demo, { referralId: referral.id }, `${who.user.name} answered the question.`, [referral.patientId]);
  return done({ message: "Answer sent to the patient" });
}

// --- Patient ---

export async function bookAppointment(input: {
  referralId: string | null;
  slotId: string;
  fields: string[];
  visitReason?: string;
}): Promise<Result> {
  const who = await actor("patient");
  if (!who) return fail(SIGNED_OUT);
  const { user, demo, world } = who;
  const referral = input.referralId ? world.referrals.find((r) => r.id === input.referralId) : null;
  if (referral === undefined) return fail(MISSING);
  if (referral && statusOf(referral) !== "to_book") return fail("This referral is already booked or answered.");

  const slot = world.open(referral ? referral.onlineAllowed : true).find((s) => s.id === input.slotId);
  const doctor = world.doctor(slot?.doctorId ?? null);
  if (!slot || !doctor) return fail("That time is no longer open. Pick another.");
  if (referral && doctor.id === referral.referrerId) return fail("Choose a different doctor from the one who referred you.");
  if (referral && doctor.specialty !== referral.specialty) return fail("That doctor is in a different specialty.");
  if (world.appointments.length >= 50) return fail("This demo copy is full. Reset the demo data to continue.");

  const { data, error } = await db().from("appointments").insert({
    demo_id: demo, patient_id: user.id, doctor_id: doctor.id, slot_id: slot.id, referral_id: referral?.id ?? null,
    approved_fields: cleanFields(input.fields), visit_reason: referral ? "" : (text(input.visitReason, 500) ?? ""),
  }).select("id").single();
  // 23505: unique violation, so someone else took the time or the referral was just booked.
  if (error) return fail(error.code === "23505" ? "That time was just taken. Pick another." : SAVE_FAILED);

  const target = { referralId: referral?.id, appointmentId: data.id };
  const line = `${user.name} booked ${doctor.name} for ${when(slot.startsAt)}.`;
  await record(demo, target, line, [doctor.id], `New booking from ${user.name}, ${when(slot.startsAt)}. Please confirm it.`);
  if (referral) {
    // An in-network booking closes any outside-doctor link.
    await db().from("share_links").update({ revoked_at: new Date().toISOString() })
      .eq("demo_id", demo).eq("referral_id", referral.id).is("revoked_at", null).is("replied_at", null);
    await db().from("notifications").insert({
      demo_id: demo, account_id: referral.referrerId, referral_id: referral.id, appointment_id: data.id, message: line,
    });
  }
  return done({
    message: `Sent to ${doctor.name} to confirm`,
    href: referral ? `/patient/${referral.id}` : `/patient/visits/${data.id}`,
  });
}

export async function rescheduleVisit(appointmentId: string, slotId: string): Promise<Result> {
  const who = await actor("patient");
  if (!who) return fail(SIGNED_OUT);
  const { user, demo, world } = who;
  const visit = world.appointments.find((a) => a.id === appointmentId);
  if (!visit || visit.seenAt) return fail("This visit can't be moved.");
  const referral = world.referrals.find((r) => r.id === visit.referralId);
  const slot = world.open(referral ? referral.onlineAllowed : true).find((s) => s.id === slotId);
  // Same doctor only: what was approved for them must not carry over to someone else.
  if (!slot || slot.doctorId !== visit.doctorId) return fail("That time is no longer open. Pick another.");
  const { data, error } = await db().from("appointments").update({ slot_id: slot.id, confirmed_at: null })
    .eq("demo_id", demo).eq("id", visit.id).is("seen_at", null).select("id");
  if (error) return fail(error.code === "23505" ? "That time was just taken. Pick another." : SAVE_FAILED);
  if (!data?.length) return fail(MISSING);
  await record(demo, { referralId: visit.referralId, appointmentId: visit.id },
    `${user.name} moved the visit to ${when(slot.startsAt)}.`, [visit.doctorId],
    `${user.name} moved their visit to ${when(slot.startsAt)}. Please confirm it.`);
  return done({
    message: "New time sent to the doctor to confirm",
    href: referral ? `/patient/${referral.id}` : `/patient/visits/${visit.id}`,
  });
}

export async function setBlocker(referralId: string, reason: string): Promise<Result> {
  const who = await actor("patient");
  if (!who) return fail(SIGNED_OUT);
  const referral = who.world.referrals.find((r) => r.id === referralId);
  if (!referral) return fail(MISSING);
  if (!BLOCKERS.some((b) => b.id === reason)) return fail("Choose one of the reasons.");
  if (statusOf(referral) !== "to_book") return fail("This referral is already booked.");
  const { error } = await db().from("blockers")
    .upsert({ referral_id: referral.id, demo_id: who.demo, reason }, { onConflict: "referral_id" });
  if (error) return fail(SAVE_FAILED);
  if (referral.blocker?.reason !== reason) {
    const label = BLOCKER_LABEL[reason as BlockerReason];
    await record(who.demo, { referralId: referral.id }, `${who.user.name} said what's in the way: ${label}.`,
      [referral.referrerId]);
  }
  return done({ message: `${who.world.doctor(referral.referrerId)?.name ?? "Your doctor"} can see what's in the way` });
}

export async function askQuestion(referralId: string, question: string): Promise<Result> {
  const who = await actor("patient");
  if (!who) return fail(SIGNED_OUT);
  const referral = who.world.referrals.find((r) => r.id === referralId);
  if (!referral) return fail(MISSING);
  const value = text(question, 500);
  if (!value) return fail("Write your question, up to 500 characters.");
  const { error } = await db().from("blockers").upsert(
    { referral_id: referral.id, demo_id: who.demo, reason: "nervous", question: value, answer: null },
    { onConflict: "referral_id" },
  );
  if (error) return fail(SAVE_FAILED);
  await record(who.demo, { referralId: referral.id }, `${who.user.name} asked a question.`, [referral.referrerId]);
  return done({ message: "Question sent to your doctor" });
}

export async function createShareLink(referralId: string, fields: string[]): Promise<Result> {
  const who = await actor("patient");
  if (!who) return fail(SIGNED_OUT);
  const referral = who.world.referrals.find((r) => r.id === referralId);
  if (!referral) return fail(MISSING);
  if (statusOf(referral) !== "to_book") return fail("This referral is already booked.");
  if (referral.links.length >= 10) return fail("Too many links for this referral. Reset the demo data.");

  // Only one live link per referral: a new one replaces the old.
  await db().from("share_links").update({ revoked_at: new Date().toISOString() })
    .eq("demo_id", who.demo).eq("referral_id", referral.id).is("revoked_at", null).is("replied_at", null);

  const token = randomBytes(32).toString("base64url");
  const { error } = await db().from("share_links").insert({
    demo_id: who.demo, referral_id: referral.id, token_hash: hashToken(token), approved_fields: cleanFields(fields),
    expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  });
  if (error) return fail(SAVE_FAILED);
  await record(who.demo, { referralId: referral.id }, `${who.user.name} made a secure link for an outside doctor.`);
  return done({ message: "Secure link created", token });
}

export async function revokeShareLink(linkId: string): Promise<Result> {
  const who = await actor("patient");
  if (!who) return fail(SIGNED_OUT);
  const referral = who.world.referrals.find((r) => r.links.some((l) => l.id === linkId));
  if (!referral) return fail(MISSING);
  const { error } = await db().from("share_links").update({ revoked_at: new Date().toISOString() })
    .eq("demo_id", who.demo).eq("id", linkId).is("revoked_at", null);
  if (error) return fail(SAVE_FAILED);
  await record(who.demo, { referralId: referral.id }, `${who.user.name} turned the secure link off.`);
  return done({ message: "Link revoked" });
}

// --- Patient or doctor ---

export async function cancelVisit(appointmentId: string, reason: string): Promise<Result> {
  const user = await currentUser();
  if (!user) return fail(SIGNED_OUT);
  const who = await actor(user.role);
  if (!who) return fail(SIGNED_OUT);
  const visit = who.world.appointments.find((a) => a.id === appointmentId);
  if (!visit || visit.seenAt) return fail("This visit can't be cancelled.");
  const why = text(reason, 300);
  if (user.role === "doctor" && !why) return fail("Give the patient a reason, up to 300 characters.");
  return removeVisit(who, visit, why, "cancelled");
}

/** Cancelled and declined visits are removed, which frees the time and ends the doctor's access. */
async function removeVisit(
  who: NonNullable<Awaited<ReturnType<typeof actor>>>,
  visit: Appointment,
  why: string | null,
  verb: "cancelled" | "declined",
): Promise<Result> {
  let query = db().from("appointments").delete().eq("demo_id", who.demo).eq("id", visit.id).is("seen_at", null);
  if (verb === "declined") query = query.is("confirmed_at", null);
  const { data, error } = await query.select("id");
  if (error || !data?.length) return fail("This visit has changed. Check its status.");

  const referral = [...who.world.referrals, ...who.world.received].find((r) => r.id === visit.referralId);
  const doctor = who.world.doctor(visit.doctorId);
  const byPatient = who.user.role === "patient";
  const line = `${who.user.name} ${verb} the visit on ${when(visit.startsAt)}.${why ? ` Reason: ${why}` : ""}`;
  const tell = [byPatient ? visit.doctorId : visit.patientId, referral?.referrerId];
  const next = byPatient || referral ? "" : ` Book again with ${doctor?.name ?? "a doctor"} or someone else from your home screen.`;
  await record(who.demo, { referralId: visit.referralId, appointmentId: visit.id }, line, tell, line + next);
  return done({
    message: verb === "declined" ? "Declined. The patient has been told." : "Visit cancelled",
    href: byPatient ? (referral ? `/patient/${referral.id}` : "/patient") : "/doctor",
  });
}

// --- Doctor: visits ---

export async function declineVisit(appointmentId: string, reason: string): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const visit = who.world.appointments.find((a) => a.id === appointmentId);
  if (!visit || visit.confirmedAt) return fail("This visit is no longer waiting for an answer.");
  const why = text(reason, 300);
  if (!why) return fail("Give the patient a reason, up to 300 characters.");
  return removeVisit(who, visit, why, "declined");
}

export async function confirmVisit(appointmentId: string): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const visit = who.world.appointments.find((a) => a.id === appointmentId);
  if (!visit) return fail(MISSING);
  const { data, error } = await db().from("appointments").update({ confirmed_at: new Date().toISOString() })
    .eq("demo_id", who.demo).eq("id", visit.id).is("confirmed_at", null).select("id");
  if (error || !data?.length) return fail("This visit is already confirmed.");
  await record(who.demo, { referralId: visit.referralId, appointmentId: visit.id },
    `${who.user.name} confirmed the visit on ${when(visit.startsAt)}.`, [visit.patientId]);
  return done({ message: "Visit confirmed" });
}

export async function markSeen(appointmentId: string): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const visit = who.world.appointments.find((a) => a.id === appointmentId);
  if (!visit) return fail(MISSING);
  const { data, error } = await db().from("appointments").update({ seen_at: new Date().toISOString() })
    .eq("demo_id", who.demo).eq("id", visit.id).not("confirmed_at", "is", null).is("seen_at", null).select("id");
  if (error || !data?.length) return fail("Confirm the visit first. A visit can be marked as seen once.");
  await record(who.demo, { referralId: visit.referralId, appointmentId: visit.id }, `${who.user.name} saw the patient.`);
  return done({ message: "Marked as seen" });
}

export async function sendNote(appointmentId: string, note: string): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const visit = who.world.appointments.find((a) => a.id === appointmentId);
  const referral = who.world.received.find((r) => r.id === visit?.referralId);
  if (!visit || !referral) return fail(MISSING);
  const value = text(note, 1000);
  if (!value) return fail("Write a note, up to 1,000 characters.");
  const { data, error } = await db().from("appointments").update({ note: value, note_at: new Date().toISOString() })
    .eq("demo_id", who.demo).eq("id", visit.id).not("seen_at", "is", null).is("note", null).select("id");
  if (error || !data?.length) return fail("A note can be sent once, after the visit is marked as seen.");
  await record(who.demo, { referralId: referral.id, appointmentId: visit.id }, `${who.user.name} sent a note back.`,
    [referral.referrerId, referral.patientId]);
  return done({ message: "Note sent to the referring doctor" });
}

export async function addSlot(date: string, time: string, online: boolean): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || !/^\d{2}:\d{2}$/.test(time ?? "")) return fail("Choose a date and time.");
  const start = new Date(`${date}T${time}:00+08:00`);
  const ahead = start.getTime() - Date.now();
  if (!Number.isFinite(ahead) || ahead <= 0 || ahead > 60 * 86_400_000)
    return fail("Choose a time in the next 60 days.");
  if (who.world.open(true).filter((s) => s.doctorId === who.user.id).length >= 150)
    return fail("That's plenty of open times. Remove some first.");
  const { error } = await db().from("slots")
    .insert({ demo_id: who.demo, doctor_id: who.user.id, starts_at: start.toISOString(), is_online: Boolean(online) });
  if (error) return fail(error.code === "23505" ? "You already have that time." : SAVE_FAILED);
  return done({ message: `Added ${when(start.toISOString())}` });
}

export async function removeSlot(slotId: string): Promise<Result> {
  const who = await actor("doctor");
  if (!who || !isUuid(slotId)) return fail(SIGNED_OUT);
  const { data, error } = await db().from("slots").delete()
    .eq("demo_id", who.demo).eq("doctor_id", who.user.id).eq("id", slotId).select("id");
  // 23503: the database refuses to remove a time that has a visit.
  if (error) return fail(error.code === "23503" ? "That time is booked. Cancel the visit first." : SAVE_FAILED);
  return data?.length ? done({ message: "Time removed" }) : fail(MISSING);
}

export async function saveProfile(input: {
  about: string;
  focus: string;
  languages: string;
  years: number;
  feePhp: number;
  isPublic: boolean;
}): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const field = (value: unknown, max: number) => (typeof value === "string" && value.trim().length <= max ? value.trim() : null);
  const about = field(input.about, 600);
  const focus = field(input.focus, 300);
  const languages = field(input.languages, 120);
  if (about === null || focus === null || languages === null) return fail("One of those is too long.");
  if (!Number.isInteger(input.years) || input.years < 0 || input.years > 70) return fail("Years in practice must be 0 to 70.");
  if (!Number.isInteger(input.feePhp) || input.feePhp < 0 || input.feePhp > 100_000)
    return fail("The fee must be a whole number of pesos, up to 100,000.");
  const { error } = await db().from("doctor_profiles").upsert(
    {
      demo_id: who.demo, doctor_id: who.user.id, about, focus, languages, years: input.years,
      fee_php: input.feePhp, is_public: Boolean(input.isPublic),
    },
    { onConflict: "demo_id,doctor_id" },
  );
  return error ? fail(SAVE_FAILED) : done({ message: "Profile saved" });
}

// --- Outside doctor (no account) ---

/** Public: the outside doctor has only the link. One reply per link. */
export async function replyToLink(token: string, name: string, reply: string): Promise<Result> {
  const who = text(name, 80);
  const note = text(reply, 1000);
  if (!who || !note) return fail("Add your name and a reply.");
  if (typeof token !== "string" || token.length > 100) return fail("This link is not valid.");
  const { data: row } = await db().from("share_links").select("*").eq("token_hash", hashToken(token)).maybeSingle();
  if (!row || linkState(toLink(row), new Date()) !== "active") return fail("This link no longer accepts replies.");
  const { data, error } = await db().from("share_links")
    .update({ reply_name: who, reply: note, replied_at: new Date().toISOString() })
    .eq("id", row.id).is("replied_at", null).is("revoked_at", null).select("id");
  if (error || !data?.length) return fail("This link no longer accepts replies.");
  const { data: referral } = await db().from("referrals").select("id, patient_id, referrer_id")
    .eq("id", row.referral_id).maybeSingle();
  if (referral) {
    await record(row.demo_id, { referralId: referral.id }, "An outside doctor replied through the secure link.",
      [referral.referrer_id, referral.patient_id]);
  }
  return done({ message: "Reply sent" });
}
