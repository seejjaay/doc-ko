import Link from "next/link";
import { Chip, Empty, PageHead, visitTime } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";
import { statusOf } from "@/lib/rules";
import type { Appointment } from "@/lib/types";

export const metadata = { title: "Your visits" };

export default async function SpecialistHome() {
  const { user, demo } = await requireUser("specialist");
  const world = await loadDemo(demo, user);
  const visits = [...world.appointments].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const groups = [
    { title: "To confirm", list: visits.filter((a) => !a.confirmedAt && !a.seenAt), attention: true },
    { title: "Upcoming", list: visits.filter((a) => a.confirmedAt && !a.seenAt), attention: false },
    { title: "Seen", list: visits.filter((a) => a.seenAt).reverse(), attention: false },
  ];

  const card = (a: Appointment, attention: boolean) => (
    <li key={a.id}>
      <Link href={`/specialist/${a.id}`} className={`card card-link ${attention ? "card-attention" : ""}`}>
        <span className="flex items-start justify-between gap-3">
          <span className="text-lead font-extrabold">{world.patient(a.patientId)?.name}</span>
          <Chip status={statusOf({ appointment: a, links: [] })} />
        </span>
        <span className="mt-1 block">{visitTime(a.startsAt, a.isOnline)}</span>
        {!a.referralId && <span className="block text-muted">Booked without a referral</span>}
      </Link>
    </li>
  );

  return (
    <>
      <PageHead title="Your visits" />
      {groups.filter((g) => g.list.length).map((g) => (
        <section key={g.title} className="mb-10">
          <h2>{g.title}</h2>
          <ul className="mt-4 grid gap-4">{g.list.map((a) => card(a, g.attention))}</ul>
        </section>
      ))}
      {!visits.length && <Empty>No bookings yet. They appear here when a patient books you.</Empty>}
    </>
  );
}
