import { peso, km } from "./format";
import type {
  Appointment, BlockerReason, Doctor, Option, Patient, Slot, SortKey, Status, Urgency,
} from "./types";

export const STATUSES: Status[] = ["to_book", "booked", "seen", "note_returned"];

export const STATUS_LABEL: Record<Status, string> = {
  to_book: "To book",
  booked: "Booked",
  seen: "Seen",
  note_returned: "Note returned",
};

export const URGENCY_LABEL: Record<Urgency, string> = {
  routine: "Routine",
  soon: "Soon",
  urgent: "Urgent",
};

export const BLOCKERS: { id: BlockerReason; label: string }[] = [
  { id: "cost", label: "Too expensive" },
  { id: "schedule", label: "Schedule doesn't work" },
  { id: "distance", label: "Too far" },
  { id: "nervous", label: "Nervous or unsure" },
];

export const BLOCKER_LABEL = Object.fromEntries(BLOCKERS.map((b) => [b.id, b.label])) as Record<
  BlockerReason,
  string
>;

export function statusOf(referral: { appointment: Appointment | null }): Status {
  const visit = referral.appointment;
  if (!visit) return "to_book";
  return visit.note ? "note_returned" : visit.seenAt ? "seen" : "booked";
}

/** What a receiving doctor sees from the patient's side: the referrer's reason and the patient's note. */
export function sharedWith(visit: Appointment, reason: string | undefined) {
  const has = (field: string) => visit.approvedFields.includes(field);
  return {
    reason: reason && has("reason") ? reason : null,
    // Older direct bookings recorded consent for their text as "reason".
    note: visit.visitReason && (has("note") || (!visit.referralId && has("reason"))) ? visit.visitReason : null,
  };
}

export type DoctorFilter = {
  query: string;
  specialty: string;
  hospital: string;
  mode: "" | "online" | "clinic";
  maxFee: number | null;
};

export const NO_FILTER: DoctorFilter = { query: "", specialty: "", hospital: "", mode: "", maxFee: null };

/** Every word typed must appear in the doctor's name, specialty, hospital or what they treat. */
export function filterDoctors(options: Option[], filter: DoctorFilter, focus: Record<string, string> = {}): Option[] {
  const words = filter.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return options.filter(({ doctor, slots }) => {
    const text = [doctor.name, doctor.specialty, doctor.hospital, doctor.area, focus[doctor.id] ?? ""].join(" ").toLowerCase();
    return (
      words.every((w) => text.includes(w)) &&
      (!filter.specialty || doctor.specialty === filter.specialty) &&
      (!filter.hospital || doctor.hospital === filter.hospital) &&
      (filter.maxFee === null || doctor.feePhp <= filter.maxFee) &&
      (!filter.mode || slots.some((s) => s.isOnline === (filter.mode === "online")))
    );
  });
}

export const CHECK_IN_AFTER_DAYS = 3;

export function checkInDue(createdAt: string, now: Date) {
  return now.getTime() - new Date(createdAt).getTime() >= CHECK_IN_AFTER_DAYS * 86_400_000;
}

/** Evening or weekend in the Philippines (UTC+8, no daylight saving). */
export function isOffHours(iso: string) {
  const local = new Date(new Date(iso).getTime() + 8 * 3_600_000);
  return local.getUTCDay() === 0 || local.getUTCDay() === 6 || local.getUTCHours() >= 17;
}

export function openSlots(slots: Slot[], taken: Set<string>, now: Date, onlineAllowed: boolean) {
  return slots
    .filter((s) => !taken.has(s.id) && new Date(s.startsAt) > now && (onlineAllowed || !s.isOnline))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function optionsFor(specialty: string, doctors: Doctor[], open: Slot[]): Option[] {
  return doctors
    .filter((d) => d.specialty === specialty)
    .map((doctor) => ({ doctor, slots: open.filter((s) => s.doctorId === doctor.id) }));
}

const soonest = (o: Option) => o.slots[0]?.startsAt ?? "9999";

export function sortOptions(options: Option[], sort: SortKey, recommendedId: string | null): Option[] {
  const by: Record<SortKey, (a: Option, b: Option) => number> = {
    cost: (a, b) => a.doctor.feePhp - b.doctor.feePhp,
    distance: (a, b) => a.doctor.distanceKm - b.doctor.distanceKm,
    soonest: (a, b) => soonest(a).localeCompare(soonest(b)),
    recommended: (a, b) =>
      Number(b.doctor.id === recommendedId) - Number(a.doctor.id === recommendedId) ||
      a.doctor.feePhp - b.doctor.feePhp,
  };
  return [...options].sort(by[sort]);
}

/** Simple rules, no AI: what to offer once the patient says why they haven't booked. */
export function suggest(
  reason: Exclude<BlockerReason, "nervous">,
  options: Option[],
  { recommendedId, onlineAllowed }: { recommendedId: string | null; onlineAllowed: boolean },
): { headline: string; options: Option[] } {
  const base = options.find((o) => o.doctor.id === recommendedId)?.doctor;

  if (reason === "cost") {
    const cheaper = base ? options.filter((o) => o.doctor.feePhp < base.feePhp) : [];
    if (base && cheaper.length)
      return { headline: `Lower fees than ${base.name} (${peso(base.feePhp)})`, options: sortOptions(cheaper, "cost", null) };
    return {
      headline: base ? `${base.name} already has the lowest fee` : "Lowest fees first",
      options: sortOptions(options, "cost", null),
    };
  }

  if (reason === "schedule") {
    const reordered = options.map((o) => ({
      doctor: o.doctor,
      slots: [...o.slots].sort((a, b) => Number(isOffHours(b.startsAt)) - Number(isOffHours(a.startsAt))),
    }));
    return {
      headline: "Evenings, weekends and other doctors",
      options: reordered.sort(
        (a, b) =>
          b.slots.filter((s) => isOffHours(s.startsAt)).length - a.slots.filter((s) => isOffHours(s.startsAt)).length,
      ),
    };
  }

  const closer = base ? options.filter((o) => o.doctor.distanceKm < base.distanceKm) : [];
  const online = onlineAllowed
    ? options
        .filter((o) => !closer.includes(o))
        .map((o) => ({ doctor: o.doctor, slots: o.slots.filter((s) => s.isOnline) }))
        .filter((o) => o.slots.length)
    : [];
  const found = [...sortOptions(closer, "distance", null), ...online];
  if (base && found.length) {
    const headline = closer.length
      ? `Closer than ${base.name} (${km(base.distanceKm)})${online.length ? ", and online visits" : ""}`
      : "Online visits your doctor allows";
    return { headline, options: found };
  }
  return {
    headline: base
      ? `${base.name} is already the closest${onlineAllowed ? "" : ", and your doctor has not allowed an online visit"}`
      : "Closest first",
    options: sortOptions(options, "distance", null),
  };
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Describes a doctor's real open times, so the text can never go stale when they change them. */
export function scheduleSummary(slots: Slot[]) {
  if (!slots.length) return "No open times";
  const local = slots.map((s) => new Date(new Date(s.startsAt).getTime() + 8 * 3_600_000));
  const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => local.some((t) => t.getUTCDay() === d));
  const has = (from: number, to: number) => local.some((t) => t.getUTCHours() >= from && t.getUTCHours() < to);
  const times = [has(0, 12) && "mornings", has(12, 17) && "afternoons", has(17, 24) && "evenings"].filter(Boolean);
  const list = (items: unknown[]) => items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : String(items[0]);
  const dayText = days.length >= 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d)) && days.length === 5
    ? "Weekdays"
    : list(days.map((d) => DAY_NAMES[d]));
  return `${dayText}, ${list(times)}`;
}

/** A doctor may refer only their own patients: ones they have seen, or whose family doctor they are. */
export function canRefer(doctorId: string, patient: Patient, visits: Appointment[]) {
  return (
    patient.familyDoctorId === doctorId ||
    visits.some((v) => v.patientId === patient.id && v.doctorId === doctorId && v.seenAt)
  );
}

/** The dates, from tomorrow and for so many weeks, that fall on the chosen weekdays (0 is Sunday). */
export function weeklyDates(today: string, weeks: number, days: number[]) {
  const start = new Date(`${today}T00:00:00Z`).getTime();
  return Array.from({ length: weeks * 7 }, (_, i) => new Date(start + (i + 1) * 86_400_000))
    .filter((d) => days.includes(d.getUTCDay()))
    .map((d) => d.toISOString().slice(0, 10));
}

/** Where to go after signing up. Only a page inside the patient's own area, never another site. */
export function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/patient(?=$|[/?])/.test(next) && !/\/\/|\\/.test(next) ? next : "/patient";
}

/** The booking screen for one doctor, used as the place to return to after sign-up. */
export const bookingPath = (specialty: string, doctorId: string) =>
  `/patient/find?specialty=${encodeURIComponent(specialty)}&doctor=${doctorId}`;
