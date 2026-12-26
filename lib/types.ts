export type Role = "patient" | "doctor";
export type Status = "to_book" | "booked" | "seen" | "note_returned";
export type Urgency = "routine" | "soon" | "urgent";
export type BlockerReason = "cost" | "schedule" | "distance" | "nervous";
export type SortKey = "recommended" | "cost" | "soonest" | "distance";

export type User = { id: string; role: Role; email: string | null; name: string; phone: string | null };

export type Message = { id: string; thread: string; senderId: string; body: string; createdAt: string };

export type Doctor = {
  id: string;
  name: string;
  specialty: string;
  hospital: string;
  area: string;
  distanceKm: number;
  feePhp: number;
  offersOnline: boolean;
};

export type Patient = {
  id: string;
  name: string;
  age: number;
  area: string;
  history: string;
  medications: string;
  allergies: string;
  familyDoctorId: string | null;
};

export type Profile = {
  doctorId: string;
  about: string;
  focus: string;
  languages: string;
  years: number;
  feePhp: number;
  isPublic: boolean;
};

export type Slot = { id: string; doctorId: string; startsAt: string; isOnline: boolean };

export type Appointment = {
  id: string;
  patientId: string;
  doctorId: string;
  slotId: string;
  referralId: string | null;
  startsAt: string;
  isOnline: boolean;
  /** What the receiving doctor may see: "reason", "note". */
  approvedFields: string[];
  /** The patient's note. */
  visitReason: string;
  meetingUrl: string | null;
  payment: { amountPhp: number; refundedAt: string | null } | null;
  seenAt: string | null;
  note: string | null;
  noteAt: string | null;
  createdAt: string;
};

export type Blocker = { reason: BlockerReason };

export type Referral = {
  id: string;
  patientId: string;
  referrerId: string;
  specialty: string;
  reason: string;
  urgency: Urgency;
  recommendedDoctorId: string | null;
  onlineAllowed: boolean;
  createdAt: string;
  appointment: Appointment | null;
  blocker: Blocker | null;
  /** Set while the patient has chosen their own doctor elsewhere. */
  outsideAt: string | null;
};

export type HistoryEntry = { id: string; referralId: string | null; appointmentId: string | null; message: string; createdAt: string };

export type Notice = {
  id: string;
  referralId: string | null;
  appointmentId: string | null;
  message: string;
  readAt: string | null;
  createdAt: string;
};

export type Option = { doctor: Doctor; slots: Slot[] };
