import Link from "next/link";
import { Stamp, visitTime } from "@/components/parts";
import { DoctorSwitch } from "@/components/specialist-controls";
import { requireDemo } from "@/lib/demo";
import { loadDemo } from "@/lib/queries";
import { statusOf } from "@/lib/rules";

export const metadata = { title: "Your bookings" };

export default async function SpecialistHome({ searchParams }: PageProps<"/specialist">) {
  const demo = await requireDemo();
  const { as } = await searchParams;
  const world = await loadDemo(demo);
  const specialists = world.doctors.filter((d) => d.role === "specialist");
  // Default to whoever was booked most recently, so the demo story continues without hunting.
  const me =
    specialists.find((d) => d.id === as) ??
    world.doctor(world.appointments[0]?.doctorId ?? null) ??
    specialists[0]!;
  const visits = world.appointments
    .filter((a) => a.doctorId === me.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <h1>Your bookings</h1>
      <DoctorSwitch doctors={specialists} current={me.id} />
      <ul className="mt-6 grid gap-3">
        {visits.map((a) => (
          <li key={a.id}>
            <Link href={`/specialist/${a.id}`} className="sheet">
              <span className="flex items-start justify-between gap-3">
                <span className="font-display text-lead font-bold">{world.patient(a.patientId)?.name}</span>
                <Stamp status={statusOf({ appointment: a, links: [] })} />
              </span>
              <span className="block">{visitTime(a.startsAt, a.isOnline)}</span>
              {!a.referralId && <span className="block text-ink-soft">Booked without a referral</span>}
            </Link>
          </li>
        ))}
      </ul>
      {!visits.length && <p className="mt-6">No bookings for {me.name} yet. Book one as a patient and it appears here.</p>}
    </>
  );
}
