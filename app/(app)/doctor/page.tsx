import Link from "next/link";
import { AppointmentCard, Empty } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { dateKey, greeting } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { statusOf } from "@/lib/rules";
import type { Appointment } from "@/lib/types";

export const metadata = { title: "Your visits" };

export default async function DoctorVisits() {
  const { user, demo } = await requireUser("doctor");
  const world = await loadDemo(demo, user);
  const visits = [...world.appointments].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const needsLink = (a: Appointment) => a.isOnline && !a.meetingUrl && !a.seenAt;
  const upcoming = visits.filter((a) => !a.seenAt);
  const seen = visits.filter((a) => a.seenAt).reverse();

  const weekAhead = dateKey(new Date(world.now.getTime() + 7 * 86_400_000));
  const glance = [
    { label: "Upcoming visits", value: upcoming.length, href: "/doctor" },
    { label: "Meeting links to send", value: visits.filter(needsLink).length, href: "/doctor" },
    {
      label: "Patients stuck booking",
      value: world.referrals.filter((r) => statusOf(r) === "to_book" && r.blocker).length,
      href: "/doctor/referrals",
    },
    {
      label: "Open times, next 7 days",
      value: world.open(true).filter((s) => s.doctorId === user.id && dateKey(s.startsAt) <= weekAhead).length,
      href: "/doctor/times",
    },
  ];

  const list = (title: string, items: Appointment[]) =>
    items.length > 0 && (
      <section className="mt-8">
        <h2>{title}</h2>
        <ul className="mt-4 grid gap-4 @3xl:grid-cols-2">
          {items.map((a) => (
            <li key={a.id}>
              <AppointmentCard
                href={`/doctor/visits/${a.id}`}
                name={world.patient(a.patientId)!.name}
                sub={needsLink(a) ? "Needs a meeting link" : a.referralId ? "Referred to you" : "Booked without a referral"}
                startsAt={a.startsAt}
                isOnline={a.isOnline}
                status={statusOf({ appointment: a })}
                attention={needsLink(a)}
              />
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div className="page-wide xl:grid xl:grid-cols-[minmax(0,1fr)_21rem] xl:items-start xl:gap-10">
      <div className="@container">
        <p className="text-lead text-muted">{greeting(world.now)}, Dr. {user.name.split(" ").at(-1)}</p>
        <h1 className="mt-1">Your visits</h1>
        {list("Upcoming", upcoming)}
        {list("Seen", seen)}
        {!visits.length && <div className="mt-8"><Empty>No bookings yet. They appear here when a patient books you.</Empty></div>}
      </div>

      <aside aria-label="At a glance" className="mt-10 xl:mt-0">
        <h2>At a glance</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {glance.map((g) => (
            <li key={g.label}>
              <Link href={g.href} className="tile">
                <span className="text-title font-extrabold text-primary">{g.value}</span>
                {g.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-3">
          <Link href="/doctor/referrals/new" className="btn btn-primary">Refer a patient</Link>
          <Link href="/doctor/times" className="btn">Open your schedule</Link>
        </div>
      </aside>
    </div>
  );
}
