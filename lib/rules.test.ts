import { describe, expect, it } from "vitest";
import {
  canRefer, checkInDue, cleanFields, isOffHours, isOutside, linkState, openSlots, optionsFor, pickApproved, scheduleSummary, statusOf,
  suggest,
} from "./rules";
import type { Appointment, Doctor, Patient, ShareLink, Slot } from "./types";

const now = new Date("2026-12-26T06:00:00Z");

const doctor = (id: string, feePhp: number, distanceKm: number): Doctor => ({
  id, name: id, specialty: "Cardiology", area: "x", distanceKm, feePhp,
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
  ({ confirmedAt: null, seenAt: null, note: null, ...patch }) as Appointment;
const link = (patch: Partial<ShareLink> = {}) =>
  ({ repliedAt: null, revokedAt: null, expiresAt: "2027-01-02T00:00:00Z", ...patch }) as ShareLink;

describe("status", () => {
  it("moves To book > Booked > Confirmed > Seen > Note returned", () => {
    expect(statusOf({ appointment: null, links: [] })).toBe("to_book");
    expect(statusOf({ appointment: visit(), links: [] })).toBe("booked");
    expect(statusOf({ appointment: visit({ confirmedAt: "x" }), links: [] })).toBe("confirmed");
    expect(statusOf({ appointment: visit({ seenAt: "x" }), links: [] })).toBe("seen");
    expect(statusOf({ appointment: visit({ seenAt: "x", note: "ok" }), links: [] })).toBe("note_returned");
  });
  it("stays To book with an outside link until that doctor replies", () => {
    const open = { appointment: null, links: [link()] };
    expect([statusOf(open), isOutside(open, now)]).toEqual(["to_book", true]);
    expect(statusOf({ appointment: null, links: [link({ repliedAt: "x" })] })).toBe("note_returned");
  });
});

describe("secure link", () => {
  it("expires and can be revoked", () => {
    expect(linkState(link(), now)).toBe("active");
    expect(linkState(link({ expiresAt: "2026-12-25T00:00:00Z" }), now)).toBe("expired");
    expect(linkState(link({ revokedAt: "x" }), now)).toBe("revoked");
  });
});

describe("approved information", () => {
  const values = { reason: "R", history: "H", medications: "M", allergies: "A" };
  it("leaves out everything not approved", () => {
    const shown = pickApproved(["reason", "allergies"], values);
    expect(shown.map((s) => s.value)).toEqual(["R", "A"]);
    expect(JSON.stringify(shown)).not.toContain('"H"');
  });
  it("ignores unknown and repeated field names from the browser", () => {
    expect(cleanFields(["history", "history", "password", 3])).toEqual(["history"]);
    expect(cleanFields("history")).toEqual([]);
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
