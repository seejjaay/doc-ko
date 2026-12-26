export type Role = "patient" | "doctor";
export type Status = "to_book" | "booked" | "confirmed" | "seen" | "note_returned";
export type Urgency = "routine" | "soon" | "urgent";
export type BlockerReason = "cost" | "schedule" | "distance" | "nervous";
export type ShareField = "reason" | "history" | "medications" | "allergies";
export type SortKey = "recommended" | "cost" | "soonest" | "distance";

export type User = { id: string; role: Role; email: string; name: string };

export type Doctor = {
  id: string;
  name: string;
  specialty: string;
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
  approvedFields: ShareField[];
  visitReason: string;
  confirmedAt: string | null;
  seenAt: string | null;
  note: string | null;
  noteAt: string | null;
  createdAt: string;
};

export type Blocker = { reason: BlockerReason; question: string | null; answer: string | null };

export type ShareLink = {
  id: string;
  referralId: string;
  approvedFields: ShareField[];
  expiresAt: string;
  revokedAt: string | null;
  replyName: string | null;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
};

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
  links: ShareLink[];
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
