import "server-only";
import { cache } from "react";
import { threadsFor } from "./chat";
import { db } from "./db";
import { openSlots } from "./rules";
import type {
  Appointment, Doctor, HistoryEntry, Message, Notice, Patient, Profile, Referral, Slot, User,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back untyped from the database */
function rows(result: { data: any; error: { message: string } | null }): any[] {
  if (result.error) throw new Error(result.error.message);
  return result.data ?? [];
}

// A doctor's location is their hospital's.
const toDoctor = (r: any): Doctor => ({
  id: r.id, name: r.name, specialty: r.specialty, hospital: r.hospitals?.name ?? "",
  area: r.hospitals?.area ?? r.area, distanceKm: Number(r.hospitals?.distance_km ?? r.distance_km),
  feePhp: r.fee_php, offersOnline: r.offers_online,
});

export async function loadPeople(demo: string) {
  const [doctors, patients] = await Promise.all([
    db().from("doctors").select("*, hospitals(name, area, distance_km)").order("fee_php"),
    // The sample patients, plus anyone who signed up in this demo copy.
    db().from("patients").select("*").or(`demo_id.is.null,demo_id.eq.${demo}`).order("id"),
  ]);
  return {
    doctors: rows(doctors).map(toDoctor),
    patients: rows(patients).map((r): Patient => ({ ...r, familyDoctorId: r.family_doctor_id })),
  };
}

const toPayment = (p: any) => (p ? { amountPhp: p.amount_php as number, refundedAt: p.refunded_at as string | null } : null);

/**
 * One visitor's demo copy, cut down to what the signed-in person may see. Every page and action reads
 * through here, so a record that isn't theirs simply isn't found.
 */
export const loadDemo = cache(async (demo: string, user: User) => {
  const [people, profileRows, slotRows, referralRows, visitRows, blockerRows, paymentRows] = await Promise.all([
    loadPeople(demo),
    db().from("doctor_profiles").select("*").eq("demo_id", demo),
    db().from("slots").select("*").eq("demo_id", demo).order("starts_at").limit(2000),
    db().from("referrals").select("*").eq("demo_id", demo).order("created_at", { ascending: false }),
    db().from("appointments").select("*").eq("demo_id", demo).order("created_at", { ascending: false }),
    db().from("blockers").select("*").eq("demo_id", demo),
    db().from("payments").select("*").eq("demo_id", demo),
  ]);

  const profiles: Profile[] = rows(profileRows).map((r) => ({
    doctorId: r.doctor_id, about: r.about, focus: r.focus, languages: r.languages, years: r.years,
    feePhp: r.fee_php, isPublic: r.is_public,
  }));
  // A doctor's own fee, once set, is the one shown and compared everywhere.
  const doctors = people.doctors.map((d) => ({ ...d, feePhp: profiles.find((p) => p.doctorId === d.id)?.feePhp ?? d.feePhp }));

  const slots: Slot[] = rows(slotRows).map((r) => ({
    id: r.id, doctorId: r.doctor_id, startsAt: r.starts_at, isOnline: r.is_online,
  }));
  const slotById = new Map(slots.map((s) => [s.id, s]));

  const payments = rows(paymentRows);
  const all: Appointment[] = rows(visitRows).map((r) => ({
    id: r.id, patientId: r.patient_id, doctorId: r.doctor_id, slotId: r.slot_id, referralId: r.referral_id,
    startsAt: slotById.get(r.slot_id)?.startsAt ?? r.created_at,
    isOnline: slotById.get(r.slot_id)?.isOnline ?? false,
    approvedFields: r.approved_fields, visitReason: r.visit_reason, meetingUrl: r.meeting_url,
    payment: toPayment(payments.find((p) => p.appointment_id === r.id)),
    seenAt: r.seen_at, note: r.note, noteAt: r.note_at, createdAt: r.created_at,
  }));
  // Worked out before filtering: a time someone else booked is still taken.
  const taken = new Set(all.map((a) => a.slotId));

  const blockers = rows(blockerRows);
  const appointments = all.filter((a) => (user.role === "patient" ? a.patientId : a.doctorId) === user.id);

  const everyReferral = rows(referralRows).map((r): Referral => {
    const blocker = blockers.find((b) => b.referral_id === r.id);
    return {
      id: r.id, patientId: r.patient_id, referrerId: r.referrer_id, specialty: r.specialty, reason: r.reason,
      urgency: r.urgency, recommendedDoctorId: r.recommended_doctor_id, onlineAllowed: r.online_allowed,
      createdAt: r.created_at,
      appointment: all.find((a) => a.referralId === r.id) ?? null,
      blocker: blocker ? { reason: blocker.reason } : null,
      outsideAt: r.outside_at,
    };
  });
  // Kept apart on purpose: a doctor sees everything on a referral they sent, but only what the patient
  // approved on one they received.
  const referrals = everyReferral.filter((r) => (user.role === "patient" ? r.patientId : r.referrerId) === user.id);
  const received = everyReferral.filter((r) => user.role === "doctor" && r.appointment?.doctorId === user.id);
  const now = new Date();

  return {
    ...people,
    doctors,
    now,
    referrals,
    received,
    appointments,
    slots,
    taken,
    open: (onlineAllowed: boolean) => openSlots(slots, taken, now, onlineAllowed),
    doctor: (id: string | null) => doctors.find((d) => d.id === id),
    patient: (id: string) => people.patients.find((p) => p.id === id),
    profile: (id: string) => profiles.find((p) => p.doctorId === id),
  };
});

export type Demo = Awaited<ReturnType<typeof loadDemo>>;

export async function loadHistory(demo: string, key: { referralId: string } | { appointmentId: string }) {
  const query = db().from("events").select("*").eq("demo_id", demo).order("created_at");
  const result = await ("referralId" in key
    ? query.eq("referral_id", key.referralId)
    : query.eq("appointment_id", key.appointmentId));
  return rows(result).map((r): HistoryEntry => ({
    id: r.id, referralId: r.referral_id, appointmentId: r.appointment_id, message: r.message, createdAt: r.created_at,
  }));
}

export async function loadNotices(demo: string, accountId: string) {
  const result = await db().from("notifications").select("*").eq("demo_id", demo).eq("account_id", accountId)
    .order("created_at", { ascending: false }).limit(60);
  return rows(result).map((r): Notice => ({
    id: r.id, referralId: r.referral_id, appointmentId: r.appointment_id, message: r.message,
    readAt: r.read_at, createdAt: r.created_at,
  }));
}

export async function countUnread(demo: string, accountId: string) {
  const { count, error } = await db().from("notifications").select("*", { count: "exact", head: true })
    .eq("demo_id", demo).eq("account_id", accountId).is("read_at", null);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export const loadMessages = cache(async (demo: string): Promise<Message[]> => {
  const result = await db().from("messages").select("*").eq("demo_id", demo).order("created_at").limit(1000);
  return rows(result).map((r) => ({ id: r.id, thread: r.thread, senderId: r.sender_id, body: r.body, createdAt: r.created_at }));
});

/** The signed-in person's conversations, each with its messages and how many are new to them. */
export async function loadThreads(demo: string, user: User) {
  const [world, messages, reads] = await Promise.all([
    loadDemo(demo, user),
    loadMessages(demo),
    db().from("message_reads").select("*").eq("demo_id", demo).eq("account_id", user.id),
  ]);
  const seen = new Map<string, string>(rows(reads).map((r) => [r.thread, r.read_at]));
  return threadsFor(user, world.appointments, world.referrals, world.received, messages.map((m) => m.thread)).map((t) => {
    const list = messages.filter((m) => m.thread === t.id);
    const since = new Date(seen.get(t.id) ?? 0);
    return { ...t, messages: list, unread: list.filter((m) => m.senderId !== user.id && new Date(m.createdAt) > since).length };
  });
}

/** What a visitor may see: doctors, their profiles and open times. No patients, visits or referrals. */
export async function loadDirectory(demo: string) {
  const [doctorRows, profileRows, slotRows, visitRows] = await Promise.all([
    db().from("doctors").select("*, hospitals(name, area, distance_km)").order("fee_php"),
    db().from("doctor_profiles").select("*").eq("demo_id", demo),
    db().from("slots").select("*").eq("demo_id", demo).order("starts_at").limit(2000),
    db().from("appointments").select("slot_id").eq("demo_id", demo),
  ]);
  const profiles: Profile[] = rows(profileRows).map((r) => ({
    doctorId: r.doctor_id, about: r.about, focus: r.focus, languages: r.languages, years: r.years,
    feePhp: r.fee_php, isPublic: r.is_public,
  }));
  const doctors = rows(doctorRows).map(toDoctor).map((d) => ({ ...d, feePhp: profiles.find((p) => p.doctorId === d.id)?.feePhp ?? d.feePhp }));
  const slots: Slot[] = rows(slotRows).map((r) => ({ id: r.id, doctorId: r.doctor_id, startsAt: r.starts_at, isOnline: r.is_online }));
  const taken = new Set<string>(rows(visitRows).map((r) => r.slot_id));
  return {
    doctors,
    open: openSlots(slots, taken, new Date(), true),
    doctor: (id: string) => doctors.find((d) => d.id === id),
    profile: (id: string) => profiles.find((p) => p.doctorId === id),
  };
}
