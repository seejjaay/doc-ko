import Link from "next/link";
import { Stamp, visitTime } from "@/components/parts";
import { requireDemo } from "@/lib/demo";
import { day } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { BLOCKER_LABEL, isOutside, statusOf } from "@/lib/rules";

export const metadata = { title: "Your referrals" };

export default async function PatientHome({ searchParams }: PageProps<"/patient">) {
  const demo = await requireDemo();
  const { as } = await searchParams;
  const world = await loadDemo(demo);
  const patient = world.patient(typeof as === "string" ? as : "ana") ?? world.patients[0]!;
  const referrals = world.referrals.filter((r) => r.patientId === patient.id);
  const direct = world.appointments.filter((a) => !a.referralId && a.patientId === patient.id);

  return (
    <>
      <h1>Your referrals</h1>
      <nav aria-label="Sample patient" className="mt-3 flex flex-wrap items-center gap-2">
        <span>Viewing as</span>
        {world.patients.map((p) => (
          <Link
            key={p.id}
            href={`/patient?as=${p.id}`}
            aria-current={p.id === patient.id ? "true" : undefined}
            className={`btn btn-small ${p.id === patient.id ? "btn-primary" : ""}`}
          >
            {p.name}
          </Link>
        ))}
      </nav>

      <ul className="mt-6 grid gap-3">
        {referrals.map((r) => {
          const status = statusOf(r);
          return (
            <li key={r.id}>
              <Link href={`/patient/${r.id}`} className="sheet">
                <span className="flex items-start justify-between gap-3">
                  <span className="font-display text-lead font-bold">{r.specialty}</span>
                  <Stamp status={status} />
                </span>
                <span className="block text-ink-soft">
                  From {world.doctor(r.referrerId)?.name} on {day(r.createdAt)}
                </span>
                {r.appointment && (
                  <span className="block">
                    {world.doctor(r.appointment.doctorId)?.name},{" "}
                    {visitTime(r.appointment.startsAt, r.appointment.isOnline)}
                  </span>
                )}
                {status === "to_book" && r.blocker && <span className="block">In the way: {BLOCKER_LABEL[r.blocker.reason]}</span>}
                {isOutside(r, world.now) && <span className="stamp mt-1">Outside doctor</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      {!referrals.length && <p className="mt-6">No referrals yet. When a doctor sends one, it appears here.</p>}

      <Link href={`/patient/find?as=${patient.id}`} className="btn mt-6">
        Book a doctor without a referral
      </Link>

      {direct.length > 0 && (
        <>
          <h2 className="mt-9">Booked without a referral</h2>
          <ul className="mt-3 grid gap-3">
            {direct.map((a) => (
              <li key={a.id} className="sheet">
                <span className="flex items-start justify-between gap-3">
                  <span className="font-display text-lead font-bold">{world.doctor(a.doctorId)?.name}</span>
                  <Stamp status={statusOf({ appointment: a, links: [] })} />
                </span>
                <span className="block">{visitTime(a.startsAt, a.isOnline)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
