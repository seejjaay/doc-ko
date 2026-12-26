import type { Role } from "./types";

// Ready-made demo accounts. The password is public on purpose: nothing here holds real information.
export const DEMO_PASSWORD = "dockodemo2026";

export const DEMO_ACCOUNTS: { id: string; role: Role; name: string; about: string }[] = [
  { id: "ana", role: "patient", name: "Ana Delmoro", about: "Has a cardiology referral to book" },
  { id: "ben", role: "patient", name: "Ben Caravilla", about: "Has a referral stuck for five days" },
  { id: "tansay", role: "doctor", name: "Dr. Elmira Tansay", about: "Referring doctor, family medicine" },
  { id: "serravilla", role: "specialist", name: "Dr. Paolo Serravilla", about: "Cardiology" },
  { id: "lacsaron", role: "specialist", name: "Dr. Mina Lacsaron", about: "Cardiology" },
  { id: "valdemor", role: "specialist", name: "Dr. Iris Valdemor", about: "Dermatology" },
  { id: "abrantina", role: "specialist", name: "Dr. Noel Abrantina", about: "Dermatology" },
  { id: "magbalon", role: "specialist", name: "Dr. Tess Magbalon", about: "Orthopedics" },
  { id: "almonria", role: "specialist", name: "Dr. Rico Almonria", about: "Orthopedics" },
];

export const ROLE_LABEL: Record<Role, string> = {
  patient: "Patient",
  doctor: "Referring doctor",
  specialist: "Specialist",
};

export const HOME: Record<Role, string> = { patient: "/patient", doctor: "/doctor", specialist: "/specialist" };

export const emailFor = (id: string) => `${id}@doc-ko.example`;
