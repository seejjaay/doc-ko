import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";
import { openSlots } from "./rules";
import type {
  Appointment, Doctor, HistoryEntry, Notice, Patient, Referral, ShareLink, Slot, Urgency, User,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back untyped from the database */
function rows(result: { data: any; error: { message: string } | null }): any[] {
  if (result.error) throw new Error(result.error.message);
  return result.data ?? [];
}

const toDoctor = (r: any): Doctor => ({
  id: r.id, name: r.name, specialty: r.specialty, role: r.role, area: r.area,
  distanceKm: Number(r.distance_km), feePhp: r.fee_php, offersOnline: r.offers_online,
});

export const toLink = (r: any): ShareLink => ({
  id: r.id, referralId: r.referral_id, approvedFields: r.approved_fields, expiresAt: r.expires_at,
  revokedAt: r.revoked_at, replyName: r.reply_name, reply: r.reply, repliedAt: r.replied_at,
  createdAt: r.created_at,
});

export async function loadPeople() {
  const [doctors, patients] = await Promise.all([
    db().from("doctors").select("*").order("fee_php"),
    db().from("patients").select("*").order("id"),
  ]);
  return { doctors: rows(doctors).map(toDoctor), patients: rows(patients) as Patient[] };
}

/**
 * One visitor's demo copy, cut down to what the signed-in person may see. Every page and action reads
 * through here, so a record that isn't theirs simply isn't found.
 */
export async function loadDemo(demo: string, user: User) {
  const [people, slotRows, referralRows, visitRows, blockerRows, linkRows] = await Promise.all([
    loadPeople(),
    db().from("slots").select("*").eq("demo_id", demo).order("starts_at").limit(2000),
    db().from("referrals").select("*").eq("demo_id", demo).order("created_at", { ascending: false }),
    db().from("appointments").select("*").eq("demo_id", demo).order("created_at", { ascending: false }),
    db().from("blockers").select("*").eq("demo_id", demo),
    db().from("share_links").select("*").eq("demo_id", demo).order("created_at", { ascending: false }),
  ]);

  const slots: Slot[] = rows(slotRows).map((r) => ({
    id: r.id, doctorId: r.doctor_id, startsAt: r.starts_at, isOnline: r.is_online,
  }));
  const slotById = new Map(slots.map((s) => [s.id, s]));

  const all: Appointment[] = rows(visitRows).map((r) => ({
    id: r.id, patientId: r.patient_id, doctorId: r.doctor_id, slotId: r.slot_id, referralId: r.referral_id,
    startsAt: slotById.get(r.slot_id)?.startsAt ?? r.created_at,
    isOnline: slotById.get(r.slot_id)?.isOnline ?? false,
    approvedFields: r.approved_fields, visitReason: r.visit_reason, confirmedAt: r.confirmed_at,
    seenAt: r.seen_at, note: r.note, noteAt: r.note_at, createdAt: r.created_at,
  }));
  // Worked out before filtering: a time someone else booked is still taken.
  const taken = new Set(all.map((a) => a.slotId));

  const blockers = rows(blockerRows);
  const links = rows(linkRows).map(toLink);
  const appointments = all.filter((a) =>
    user.role === "patient" ? a.patientId === user.id : user.role === "specialist" ? a.doctorId === user.id : true,
  );

  const referrals: Referral[] = rows(referralRows)
    .map((r): Referral => {
      const blocker = blockers.find((b) => b.referral_id === r.id);
      return {
        id: r.id, patientId: r.patient_id, referrerId: r.referrer_id, specialty: r.specialty, reason: r.reason,
        urgency: r.urgency, recommendedDoctorId: r.recommended_doctor_id, onlineAllowed: r.online_allowed,
        createdAt: r.created_at,
        appointment: all.find((a) => a.referralId === r.id) ?? null,
        blocker: blocker ? { reason: blocker.reason, question: blocker.question, answer: blocker.answer } : null,
        links: links.filter((l) => l.referralId === r.id),
      };
    })
    .filter((r) =>
      user.role === "patient" ? r.patientId === user.id
      : user.role === "doctor" ? r.referrerId === user.id
      : r.appointment?.doctorId === user.id,
    );

  const mine = user.role === "doctor" ? appointments.filter((a) => referrals.some((r) => r.id === a.referralId)) : appointments;
  const now = new Date();

  return {
    ...people,
    now,
    referrals,
    appointments: mine,
    slots,
    taken,
    open: (onlineAllowed: boolean) => openSlots(slots, taken, now, onlineAllowed),
    doctor: (id: string | null) => people.doctors.find((d) => d.id === id),
    patient: (id: string) => people.patients.find((p) => p.id === id),
  };
}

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

/** Secure-link tokens are stored only as this hash. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** What an outside doctor's link points to, looked up by the token alone. */
export async function loadShared(token: string) {
  const found = await db().from("share_links").select("*").eq("token_hash", hashToken(token)).maybeSingle();
  if (found.error) throw new Error(found.error.message);
  if (!found.data) return null;
  const link = toLink(found.data);
  const [people, referralRows] = await Promise.all([
    loadPeople(),
    db().from("referrals").select("*").eq("id", link.referralId),
  ]);
  const referral = rows(referralRows)[0];
  const patient = people.patients.find((p) => p.id === referral?.patient_id);
  const referrer = people.doctors.find((d) => d.id === referral?.referrer_id);
  if (!referral || !patient || !referrer) return null;
  return {
    link,
    patient,
    referrer,
    referral: { specialty: referral.specialty as string, reason: referral.reason as string, urgency: referral.urgency as Urgency },
  };
}
