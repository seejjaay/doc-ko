import type { Appointment, Referral, User } from "./types";

export type Thread = {
  id: string;
  /** "patient" threads are between a patient and a doctor; "doctors" threads are private to two doctors. */
  kind: "patient" | "doctors";
  /** The person on the other side. */
  otherId: string;
  patientId: string;
  /** False once the visit that connected two doctors is cancelled: the sender can still read it. */
  canSend: boolean;
};

export const patientThread = (patientId: string, doctorId: string) => `p.${patientId}.${doctorId}`;
export const doctorThread = (referralId: string, receivingDoctorId: string) => `r.${referralId}.${receivingDoctorId}`;

/**
 * Every conversation this person may open. A booking or referral has to connect the two people, and the
 * thread between two doctors belongs to one receiving doctor, so a later doctor never sees it.
 */
export function threadsFor(
  user: Pick<User, "id" | "role">,
  visits: Appointment[],
  sent: Referral[],
  received: Referral[],
  existing: string[] = [],
): Thread[] {
  const threads = new Map<string, Thread>();
  const add = (t: Thread) => threads.set(t.id, t);
  const patient = (patientId: string, doctorId: string) =>
    add({
      id: patientThread(patientId, doctorId), kind: "patient", patientId,
      otherId: user.role === "patient" ? doctorId : patientId, canSend: true,
    });

  for (const v of visits) patient(v.patientId, v.doctorId);
  for (const r of sent) patient(r.patientId, r.referrerId);
  if (user.role === "patient") return [...threads.values()];

  for (const r of received) {
    add({ id: doctorThread(r.id, user.id), kind: "doctors", patientId: r.patientId, otherId: r.referrerId, canSend: true });
  }
  for (const r of sent) {
    const current = r.appointment?.doctorId;
    if (current) add({ id: doctorThread(r.id, current), kind: "doctors", patientId: r.patientId, otherId: current, canSend: true });
    // Conversations with an earlier receiving doctor stay readable for the sender.
    for (const id of existing) {
      const [type, referralId, doctorId] = id.split(".");
      if (type === "r" && referralId === r.id && doctorId && doctorId !== current)
        add({ id, kind: "doctors", patientId: r.patientId, otherId: doctorId, canSend: false });
    }
  }
  return [...threads.values()];
}
