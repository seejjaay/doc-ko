import { describe, expect, it } from "vitest";
import { threadsFor } from "./chat";
import type { Appointment, Referral } from "./types";

const visit = (patientId: string, doctorId: string) => ({ patientId, doctorId }) as Appointment;
const referral = (id: string, patientId: string, referrerId: string, to?: string) =>
  ({ id, patientId, referrerId, appointment: to ? visit(patientId, to) : null }) as Referral;
const ids = (threads: { id: string }[]) => threads.map((t) => t.id).sort();

describe("who can message whom", () => {
  it("connects a patient only to doctors with a booking or a referral", () => {
    const threads = threadsFor({ id: "ana", role: "patient" }, [visit("ana", "heart")], [referral("r1", "ana", "family", "heart")], []);
    expect(ids(threads)).toEqual(["p.ana.family", "p.ana.heart"]);
  });
  it("never gives a patient the thread between their doctors", () => {
    const threads = threadsFor({ id: "ana", role: "patient" }, [visit("ana", "heart")], [referral("r1", "ana", "family", "heart")], []);
    expect(threads.some((t) => t.kind === "doctors")).toBe(false);
  });
  it("gives each receiving doctor their own thread with the referrer", () => {
    const threads = threadsFor({ id: "heart", role: "doctor" }, [visit("ana", "heart")], [], [referral("r1", "ana", "family", "heart")]);
    expect(ids(threads)).toEqual(["p.ana.heart", "r.r1.heart"]);
  });
  it("lets the referrer read, not write, an earlier doctor's thread", () => {
    const threads = threadsFor({ id: "family", role: "doctor" }, [], [referral("r1", "ana", "family", "bone")], [], ["r.r1.heart"]);
    expect(threads.find((t) => t.id === "r.r1.heart")?.canSend).toBe(false);
    expect(threads.find((t) => t.id === "r.r1.bone")?.canSend).toBe(true);
  });
});
