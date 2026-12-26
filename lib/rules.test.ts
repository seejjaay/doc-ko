import { describe, expect, it } from "vitest";
import {
  canRefer, checkInDue, safeNext, weeklyDates, filterDoctors, isOffHours, NO_FILTER, openSlots, optionsFor, scheduleSummary, sharedWith, statusOf, suggest,
} from "./rules";
import type { Appointment, Doctor, Patient, Slot } from "./types";

const now = new Date("2026-12-26T06:00:00Z");

const doctor = (id: string, feePhp: number, distanceKm: number): Doctor => ({
  id, name: id, specialty: "Cardiology", hospital: "h", area: "x", distanceKm, feePhp,
  offersOnline: false,
});
const slot = (id: string, doctorId: string, startsAt: string, isOnline = false): Slot => ({
  id, doctorId, startsAt, isOnline,
});
const doctors = [doctor("pricey", 1800, 3), doctor("cheap", 900, 8)];
const slots = [
  slot("p1", "pricey", "2026-12-28T01:00:00Z"), // Mon 9:00 Manila
  slot("c1", "cheap", "2026-12-28T09:30:00Z"), // Mon 17:30 Manila
  slot("c2", "cheap", "2026-12-28T10:30:00Z", true),
  slot("old", "cheap", "2026-12-20T01:00:00Z"),
];
const options = (online: boolean) => optionsFor("Cardiology", doctors, openSlots(slots, new Set(), now, online));
const visit = (patch: Partial<Appointment> = {}) =>
  ({ seenAt: null, note: null, ...patch }) as Appointment;

describe("status", () => {
  it("moves To book > Booked > Seen > Note returned", () => {
    expect(statusOf({ appointment: null })).toBe("to_book");
    expect(statusOf({ appointment: visit() })).toBe("booked");
    expect(statusOf({ appointment: visit({ seenAt: "x" }) })).toBe("seen");
    expect(statusOf({ appointment: visit({ seenAt: "x", note: "ok" }) })).toBe("note_returned");
  });
});

describe("what a receiving doctor sees", () => {
  it("is the reason and the note that were sent", () => {
    const sent = visit({ referralId: "r", approvedFields: ["reason", "note"], visitReason: "my note" });
    expect(sharedWith(sent, "the reason")).toEqual({ reason: "the reason", note: "my note" });
  });
  it("keeps text hidden that a patient chose not to share on an older visit", () => {
    const old = visit({ referralId: null, approvedFields: [], visitReason: "private" });
    expect(sharedWith(old, undefined).note).toBeNull();
    const unticked = visit({ referralId: "r", approvedFields: ["allergies"], visitReason: "" });
    expect(sharedWith(unticked, "the reason").reason).toBeNull();
  });
});

describe("doctor search", () => {
  const list = [
    { doctor: { ...doctor("a", 900, 8), name: "Dr. Mina", hospital: "Mayari Bay Medical Center" }, slots: [slot("o", "a", "x", true)] },
    { doctor: { ...doctor("b", 1800, 3), name: "Dr. Paolo", hospital: "Sinaglaya Community Hospital" }, slots: [slot("c", "b", "x")] },
  ];
  const ids = (patch: Partial<typeof NO_FILTER>, focus?: Record<string, string>) =>
    filterDoctors(list, { ...NO_FILTER, ...patch }, focus).map((o) => o.doctor.id);
  it("matches name, hospital and what they treat", () => {
    expect(ids({ query: "mina" })).toEqual(["a"]);
    expect(ids({ query: "sinaglaya hospital" })).toEqual(["b"]);
    expect(ids({ query: "knee" }, { b: "Knee pain" })).toEqual(["b"]);
    expect(ids({ query: "nobody" })).toEqual([]);
  });
  it("filters by hospital, fee and visit type", () => {
    expect(ids({ maxFee: 1000 })).toEqual(["a"]);
    expect(ids({ mode: "online" })).toEqual(["a"]);
    expect(ids({ mode: "clinic" })).toEqual(["b"]);
    expect(ids({ hospital: "Mayari Bay Medical Center" })).toEqual(["a"]);
  });
});

describe("open slots", () => {
  it("drops past, taken and disallowed online times", () => {
    expect(openSlots(slots, new Set(["p1"]), now, false).map((s) => s.id)).toEqual(["c1"]);
  });
  it("knows evenings and weekends in Manila", () => {
    expect(isOffHours("2026-12-28T09:30:00Z")).toBe(true);
    expect(isOffHours("2026-12-28T01:00:00Z")).toBe(false);
    expect(isOffHours("2026-12-27T01:00:00Z")).toBe(true);
  });
});

describe("what's stopping you", () => {
  it("too expensive shows only cheaper doctors", () => {
    const result = suggest("cost", options(true), { recommendedId: "pricey", onlineAllowed: true });
    expect(result.options.map((o) => o.doctor.id)).toEqual(["cheap"]);
    expect(result.headline).toContain("₱1,800");
  });
  it("too expensive says so when nothing is cheaper", () => {
    const result = suggest("cost", options(true), { recommendedId: "cheap", onlineAllowed: true });
    expect(result.headline).toContain("already has the lowest fee");
  });
  it("schedule puts evening and weekend times first", () => {
    const result = suggest("schedule", options(false), { recommendedId: "pricey", onlineAllowed: false });
    expect(result.options[0]?.slots[0]?.id).toBe("c1");
  });
  it("too far offers online visits only when the doctor allows them", () => {
    const yes = suggest("distance", options(true), { recommendedId: "pricey", onlineAllowed: true });
    expect(yes.options.flatMap((o) => o.slots.map((s) => s.id))).toEqual(["c2"]);
    const no = suggest("distance", options(false), { recommendedId: "pricey", onlineAllowed: false });
    expect(no.headline).toContain("not allowed");
    expect(no.options.flatMap((o) => o.slots).some((s) => s.isOnline)).toBe(false);
  });
  it("too far offers closer doctors", () => {
    const result = suggest("distance", options(false), { recommendedId: "cheap", onlineAllowed: false });
    expect(result.options.map((o) => o.doctor.id)).toEqual(["pricey"]);
  });
  it("checks in after three days", () => {
    expect(checkInDue("2026-12-23T06:00:00Z", now)).toBe(true);
    expect(checkInDue("2026-12-24T06:00:00Z", now)).toBe(false);
  });
});

describe("schedule summary", () => {
  it("describes the actual open times in Manila", () => {
    expect(scheduleSummary([slot("a", "x", "2026-12-28T09:30:00Z"), slot("b", "x", "2027-01-02T01:00:00Z")])).toBe(
      "Mon and Sat, mornings and evenings",
    );
    expect(scheduleSummary([])).toBe("No open times");
  });
});

describe("who a doctor may refer", () => {
  const patient = { id: "ana", familyDoctorId: "family" } as Patient;
  const seen = visit({ patientId: "ana", doctorId: "cheap", seenAt: "x" });
  it("allows the family doctor and a doctor who has seen them", () => {
    expect(canRefer("family", patient, [])).toBe(true);
    expect(canRefer("cheap", patient, [seen])).toBe(true);
  });
  it("refuses anyone else, including a doctor with only a booking", () => {
    expect(canRefer("pricey", patient, [seen])).toBe(false);
    expect(canRefer("cheap", patient, [visit({ patientId: "ana", doctorId: "cheap" })])).toBe(false);
  });
});

describe("weekly hours", () => {
  it("picks the chosen weekdays from tomorrow, across a month and year end", () => {
    // 2026-12-26 is a Saturday.
    expect(weeklyDates("2026-12-26", 2, [1])).toEqual(["2026-12-28", "2027-01-04"]);
    expect(weeklyDates("2026-12-26", 1, [6])).toEqual(["2027-01-02"]);
    expect(weeklyDates("2026-12-26", 4, [1, 3])).toHaveLength(8);
    expect(weeklyDates("2026-12-26", 1, [])).toEqual([]);
  });
});

describe("where sign-up sends you", () => {
  it("stays inside the patient area", () => {
    expect(safeNext("/patient/find?doctor=a")).toBe("/patient/find?doctor=a");
    for (const bad of ["https://evil.example", "//evil.example", "/doctor", "/patientx", "/patient//evil", "/patient\\..", undefined])
      expect(safeNext(bad)).toBe("/patient");
  });
});
