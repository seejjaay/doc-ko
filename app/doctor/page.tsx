import Link from "next/link";
import { Stamp } from "@/components/parts";
import { requireDemo } from "@/lib/demo";
import { day } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { BLOCKER_LABEL, isOutside, statusOf } from "@/lib/rules";

export const metadata = { title: "Referrals you sent" };

export default async function DoctorHome() {
  const demo = await requireDemo();
  const world = await loadDemo(demo);
  const me = world.doctors.find((d) => d.role === "referrer")!;

  return (
    <>
      <h1>Referrals you sent</h1>
      <p className="mt-2">Signed in as {me.name}.</p>
      <Link href="/doctor/new" className="btn btn-primary mt-4">New referral</Link>

      <ul className="mt-6 grid gap-3">
        {world.referrals.map((r) => {
          const status = statusOf(r);
          return (
            <li key={r.id}>
              <Link href={`/doctor/${r.id}`} className="sheet">
                <span className="flex items-start justify-between gap-3">
                  <span className="font-display text-lead font-bold">{world.patient(r.patientId)?.name}</span>
                  <Stamp status={status} />
                </span>
                <span className="block text-ink-soft">{r.specialty}, sent {day(r.createdAt)}</span>
                {status === "to_book" && r.blocker && (
                  <span className="block font-bold">Stuck: {BLOCKER_LABEL[r.blocker.reason]}</span>
                )}
                {isOutside(r, world.now) && <span className="stamp mt-1">Outside doctor</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      {!world.referrals.length && <p className="mt-6">No referrals yet. Send the first one.</p>}
    </>
  );
}
