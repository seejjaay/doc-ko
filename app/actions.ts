"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_ACCOUNTS, HOME } from "@/lib/accounts";
import { randomBytes } from "node:crypto";
import {
  accountByPhone, checkCode, checkPassword, checkSignupCode, createCode, createSignupCode, currentUser, endSession,
  ensureDemo, startSession,
} from "@/lib/auth";
import { threadsFor } from "@/lib/chat";
import { db } from "@/lib/db";
import { findDemo, isUuid } from "@/lib/demo";
import { dateKey, peso, when } from "@/lib/format";
import { loadDemo, loadMessages } from "@/lib/queries";
import { BLOCKER_LABEL, BLOCKERS, canRefer, safeNext, statusOf, weeklyDates } from "@/lib/rules";
import type { BlockerReason, Role, Urgency } from "@/lib/types";

// Server actions are public endpoints. Each one checks who is signed in, reads only what that person owns,
// and validates everything the browser sent.

export type Result = { ok: boolean; message: string; href?: string; code?: string };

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
  if (account.role === "patient") return fail("Patients sign in with their mobile number.");
  await startSession(account.id);
  return done({ message: `Signed in as ${account.name}`, href: HOME[account.role] });
}

const digits = (value: unknown) => (typeof value === "string" ? value.replace(/\D/g, "").slice(0, 15) : "");

export async function requestCode(phone: string): Promise<Result> {
  const code = await createCode(digits(phone));
  return code
    ? { ok: true, message: "Code ready", code }
    : fail("That number isn't registered with a clinic. Try one of the sample numbers.");
}

export async function signInWithCode(phone: string, code: string): Promise<Result> {
  const id = await checkCode(digits(phone), digits(code));
  if (!id) return fail("That code isn't right or has expired. Ask for a new one.");
  // Only patients have a mobile number on file.
  const account = DEMO_ACCOUNTS.find((a) => a.id === id);
  await startSession(id);
  return done({ message: account ? `Signed in as ${account.name}` : "Signed in", href: HOME.patient });
}

type Signup = { name: string; age: number; phone: string };

/** Checks a sign-up and returns the clean values, or the reason it can't go ahead. */
function readSignup(input: Signup): Signup | string {
  const name = text(input.name, 60);
  const phone = digits(input.phone);
  if (!name || name.length < 2) return "Enter a name.";
  if (!Number.isInteger(input.age) || input.age < 1 || input.age > 120) return "Enter an age from 1 to 120.";
  // Sample numbers only, so nobody's real number ends up in a public demo.
  if (phone.length !== 11 || !phone.startsWith("0900")) return "In this demo, use an 11-digit number starting 0900.";
  return { name, age: input.age, phone };
}

export async function requestSignup(input: Signup): Promise<Result> {
  const clean = readSignup(input);
  if (typeof clean === "string") return fail(clean);
  const demo = await ensureDemo();
  const taken = await db().from("accounts").select("id").eq("phone", clean.phone).or(`demo_id.is.null,demo_id.eq.${demo}`).limit(1);
  if (taken.data?.length || (await accountByPhone(clean.phone))) return fail("That number already has an account. Sign in instead.");
  return { ok: true, message: "Code ready", code: await createSignupCode(demo, clean.phone) };
}

export async function completeSignup(input: Signup & { code: string; next: string }): Promise<Result> {
  const clean = readSignup(input);
  if (typeof clean === "string") return fail(clean);
  const demo = await ensureDemo();
  const count = await db().from("accounts").select("*", { count: "exact", head: true }).eq("demo_id", demo);
  if ((count.count ?? 0) >= 10) return fail("This demo copy has enough sign-ups. Use a sample account instead.");
  if (!(await checkSignupCode(demo, clean.phone, digits(input.code))))
    return fail("That code isn't right or has expired. Ask for a new one.");

  const id = `u${randomBytes(6).toString("hex")}`;
  const patient = await db().from("patients")
    .insert({ id, demo_id: demo, name: clean.name, age: clean.age, area: "", history: "", medications: "", allergies: "" });
  if (patient.error) return fail(SAVE_FAILED);
  const account = await db().from("accounts").insert({ id, demo_id: demo, role: "patient", phone: clean.phone });
  if (account.error) return fail(account.error.code === "23505" ? "That number already has an account. Sign in instead." : SAVE_FAILED);
  await startSession(id);
  return done({ message: `Welcome, ${clean.name.split(" ")[0]}`, href: safeNext(input.next) });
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
  redirect("/signin");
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

// --- Patient ---

export async function bookAppointment(input: { referralId: string | null; slotId: string; note?: string }): Promise<Result> {
  const who = await actor("patient");
  if (!who) return fail(SIGNED_OUT);
  const { user, demo, world } = who;
  const referral = input.referralId ? world.referrals.find((r) => r.id === input.referralId) : null;
  if (referral === undefined) return fail(MISSING);
  if (referral && statusOf(referral) !== "to_book") return fail("This referral is already booked.");

  const slot = world.open(referral ? referral.onlineAllowed : true).find((s) => s.id === input.slotId);
  const doctor = world.doctor(slot?.doctorId ?? null);
  if (!slot || !doctor) return fail("That time is no longer open. Pick another.");
  if (referral && doctor.id === referral.referrerId) return fail("Choose a different doctor from the one who referred you.");
  if (referral && doctor.specialty !== referral.specialty) return fail("That doctor is in a different specialty.");
  if (world.appointments.length >= 50) return fail("This demo copy is full. Reset the demo data to continue.");
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (note.length > 500) return fail("Keep your note under 500 characters.");

  // Online visits are paid while booking. The amount comes from the doctor's fee, never from the browser.
  const amount = slot.isOnline ? doctor.feePhp : null;
  const { data, error } = await db().rpc("book_visit", {
    p_demo: demo, p_patient: user.id, p_doctor: doctor.id, p_slot: slot.id,
    p_referral: referral?.id ?? null, p_note: note, p_amount: amount,
  });
  // 23505: unique violation, so someone else took the time or the referral was just booked.
  if (error) return fail(error.code === "23505" ? "That time was just taken. Pick another." : SAVE_FAILED);

  const target = { referralId: referral?.id, appointmentId: data as string };
  const paid = amount === null ? "" : ` ${peso(amount)} paid online (demo).`;
  const line = `${user.name} booked ${doctor.name} for ${when(slot.startsAt)}.${paid}`;
  await record(demo, target, line, [doctor.id], `New booking from ${user.name}, ${when(slot.startsAt)}.`);
  if (referral) {
    await db().from("notifications").insert({
      demo_id: demo, account_id: referral.referrerId, referral_id: referral.id, appointment_id: data, message: line,
    });
  }
  return done({
    message: `Booked with ${doctor.name}`,
    href: referral ? `/patient/${referral.id}` : `/patient/visits/${data}`,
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
  // Same doctor, so nothing shared reaches anyone new. Same kind of visit, so what was paid still fits.
  if (!slot || slot.doctorId !== visit.doctorId || slot.isOnline !== visit.isOnline)
    return fail("That time is no longer open. Pick another.");
  // A link sent for the old time may not work for the new one.
  const { data, error } = await db().from("appointments").update({ slot_id: slot.id, meeting_url: null })
    .eq("demo_id", demo).eq("id", visit.id).is("seen_at", null).select("id");
  if (error) return fail(error.code === "23505" ? "That time was just taken. Pick another." : SAVE_FAILED);
  if (!data?.length) return fail(MISSING);
  const again = visit.isOnline ? " Send a new meeting link." : "";
  const line = `${user.name} moved the visit to ${when(slot.startsAt)}.`;
  await record(demo, { referralId: visit.referralId, appointmentId: visit.id }, line, [visit.doctorId], line + again);
  return done({ message: "Visit moved", href: referral ? `/patient/${referral.id}` : `/patient/visits/${visit.id}` });
}

/** The patient is arranging this referral with their own doctor elsewhere, or has changed their mind. */
export async function markOutside(referralId: string, outside: boolean): Promise<Result> {
  const who = await actor("patient");
  if (!who) return fail(SIGNED_OUT);
  const referral = who.world.referrals.find((r) => r.id === referralId);
  if (!referral) return fail(MISSING);
  if (statusOf(referral) !== "to_book") return fail("This referral is already booked.");
  const { error } = await db().from("referrals").update({ outside_at: outside ? new Date().toISOString() : null })
    .eq("demo_id", who.demo).eq("id", referral.id);
  if (error) return fail(SAVE_FAILED);
  if (Boolean(referral.outsideAt) !== outside) {
    await record(who.demo, { referralId: referral.id },
      outside ? `${who.user.name} chose to see their own doctor.` : `${who.user.name} is booking through Doc-Ko again.`,
      [referral.referrerId]);
  }
  return done({ message: outside ? "We've let your doctor know" : "You can book through Doc-Ko again" });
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

// --- Messages ---

/** The signed-in person, their data and the conversations they're allowed into. */
async function chat() {
  const user = await currentUser();
  if (!user) return null;
  const who = await actor(user.role);
  if (!who) return null;
  const messages = await loadMessages(who.demo);
  const threads = threadsFor(who.user, who.world.appointments, who.world.referrals, who.world.received,
    messages.map((m) => m.thread));
  return { ...who, messages, threads };
}

export async function sendMessage(threadId: string, body: string): Promise<Result> {
  const found = await chat();
  if (!found) return fail(SIGNED_OUT);
  const thread = found.threads.find((t) => t.id === threadId);
  if (!thread) return fail("You can't message about this any more.");
  if (!thread.canSend) return fail("This conversation is closed.");
  const value = text(body, 1000);
  if (!value) return fail("Write a message, up to 1,000 characters.");
  if (found.messages.length >= 500) return fail("This demo copy is full. Reset the demo data to continue.");
  const { error } = await db().from("messages")
    .insert({ demo_id: found.demo, thread: thread.id, sender_id: found.user.id, body: value });
  if (error) return fail(SAVE_FAILED);
  return done({ message: "Sent" });
}

/** Called when a conversation is opened. The badge catches up on the next refresh. */
export async function markThreadRead(threadId: string) {
  const found = await chat();
  if (!found?.threads.some((t) => t.id === threadId)) return;
  await db().from("message_reads").upsert(
    { demo_id: found.demo, account_id: found.user.id, thread: threadId, read_at: new Date().toISOString() },
    { onConflict: "demo_id,account_id,thread" },
  );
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

  // Removing the visit frees the time and ends the doctor's access; anything paid is refunded in the same step.
  const { data: refunded, error } = await db().rpc("cancel_visit", { p_demo: who.demo, p_visit: visit.id });
  if (error || refunded === null) return fail("This visit has changed. Check its status.");

  const referral = [...who.world.referrals, ...who.world.received].find((r) => r.id === visit.referralId);
  const doctor = who.world.doctor(visit.doctorId);
  const byPatient = user.role === "patient";
  const refund = refunded > 0 ? ` ${peso(refunded)} demo payment refunded.` : "";
  const line = `${user.name} cancelled the visit on ${when(visit.startsAt)}.${why ? ` Reason: ${why}` : ""}${refund}`;
  const next = byPatient || referral ? "" : ` Book again with ${doctor?.name ?? "a doctor"} or someone else from your home screen.`;
  await record(who.demo, { referralId: visit.referralId, appointmentId: visit.id }, line,
    // A refunded patient gets it in their inbox too, since the visit itself is gone.
    [byPatient ? visit.doctorId : visit.patientId, referral?.referrerId, byPatient && refunded > 0 ? visit.patientId : null], line + next);
  return done({
    message: refunded > 0 ? "Visit cancelled and refunded" : "Visit cancelled",
    href: byPatient ? (referral ? `/patient/${referral.id}` : "/patient") : "/doctor",
  });
}

// --- Doctor: visits ---

export async function addMeetingLink(appointmentId: string, url: string): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const visit = who.world.appointments.find((a) => a.id === appointmentId);
  if (!visit || !visit.isOnline || visit.seenAt) return fail("This visit doesn't need a meeting link.");
  const value = text(url, 500);
  // Patients click this, so only a plain secure web address is accepted.
  const parsed = value && URL.canParse(value) ? new URL(value) : null;
  if (!parsed || parsed.protocol !== "https:" || parsed.username || parsed.password)
    return fail("Paste a secure meeting link that starts with https://");
  const { error } = await db().from("appointments").update({ meeting_url: parsed.href })
    .eq("demo_id", who.demo).eq("id", visit.id);
  if (error) return fail(SAVE_FAILED);
  await record(who.demo, { referralId: visit.referralId, appointmentId: visit.id },
    `${who.user.name} added the meeting link for the online visit on ${when(visit.startsAt)}.`, [visit.patientId]);
  return done({ message: "Link sent to the patient" });
}

export async function markSeen(appointmentId: string): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const visit = who.world.appointments.find((a) => a.id === appointmentId);
  if (!visit) return fail(MISSING);
  const { data, error } = await db().from("appointments").update({ seen_at: new Date().toISOString() })
    .eq("demo_id", who.demo).eq("id", visit.id).is("seen_at", null).select("id");
  if (error || !data?.length) return fail("This visit is already marked as seen.");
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

/** The same hours across the chosen weekdays for several weeks. Booked times are never touched. */
export async function addWeekly(input: {
  days: number[];
  times: string[];
  online: boolean;
  weeks: number;
  replace: boolean;
}): Promise<Result> {
  const who = await actor("doctor");
  if (!who) return fail(SIGNED_OUT);
  const { user, demo, world } = who;
  const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => Array.isArray(input.days) && input.days.includes(d));
  const times = [...new Set(Array.isArray(input.times) ? input.times : [])].filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  if (!days.length) return fail("Choose at least one day.");
  if (!times.length || times.length > 12) return fail("Add between 1 and 12 times.");
  if (![1, 2, 4, 8].includes(input.weeks)) return fail("Choose how many weeks.");

  const today = dateKey(world.now);
  const last = dateKey(new Date(world.now.getTime() + input.weeks * 7 * 86_400_000));
  const wanted = weeklyDates(today, input.weeks, days).flatMap((date) =>
    times.map((time) => new Date(`${date}T${time}:00+08:00`).getTime()),
  );
  const mine = world.slots.filter((s) => s.doctorId === user.id && new Date(s.startsAt) > world.now);
  const existing = new Set(mine.map((s) => Date.parse(s.startsAt)));
  const fresh = wanted.filter((at) => !existing.has(at));
  const open = mine.filter((s) => !world.taken.has(s.id));
  const inPeriod = input.replace ? open.filter((s) => dateKey(s.startsAt) > today && dateKey(s.startsAt) <= last) : [];
  const remove = inPeriod.filter((s) => !wanted.includes(Date.parse(s.startsAt)));
  const change = inPeriod.filter((s) => wanted.includes(Date.parse(s.startsAt)) && s.isOnline !== Boolean(input.online));
  // The database hands back at most 1,000 rows, so a demo copy stays under that.
  if (open.length - remove.length + fresh.length > 250 || world.slots.length - remove.length + fresh.length > 900)
    return fail("That's more open times than this demo holds. Choose fewer weeks or times.");
  if (!fresh.length && !remove.length && !change.length) return fail("Those times are already on your schedule.");

  if (fresh.length) {
    const { error } = await db().from("slots").upsert(
      fresh.map((at) => ({ demo_id: demo, doctor_id: user.id, starts_at: new Date(at).toISOString(), is_online: Boolean(input.online) })),
      { onConflict: "demo_id,doctor_id,starts_at", ignoreDuplicates: true },
    );
    if (error) return fail(SAVE_FAILED);
  }
  if (change.length) {
    const { error } = await db().from("slots").update({ is_online: Boolean(input.online) })
      .eq("demo_id", demo).eq("doctor_id", user.id).in("id", change.map((s) => s.id));
    if (error) return fail(SAVE_FAILED);
  }
  if (remove.length) {
    const { error } = await db().from("slots").delete()
      .eq("demo_id", demo).eq("doctor_id", user.id).in("id", remove.map((s) => s.id));
    // 23503: one was booked a moment ago.
    if (error) return fail(error.code === "23503" ? "A time was just booked. Try again." : SAVE_FAILED);
  }
  const parts = [fresh.length && `added ${fresh.length}`, remove.length && `removed ${remove.length}`, change.length && `updated ${change.length}`]
    .filter(Boolean).join(", ");
  return done({ message: `Schedule saved: ${parts}` });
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
