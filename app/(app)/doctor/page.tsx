import { AppointmentCard, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";
import { statusOf } from "@/lib/rules";
import type { Appointment } from "@/lib/types";

export const metadata = { title: "Your visits" };

export default async function DoctorVisits() {
  const { user, demo } = await requireUser("doctor");
  const world = await loadDemo(demo, user);
  const visits = [...world.appointments].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const needsLink = (a: Appointment) => a.isOnline && !a.meetingUrl && !a.seenAt;
  const groups = [
    { title: "Upcoming", list: visits.filter((a) => !a.seenAt), attention: false },
    { title: "Seen", list: visits.filter((a) => a.seenAt).reverse(), attention: false },
  ];

  const card = (a: Appointment, attention: boolean) => (
    <li key={a.id}>
      <AppointmentCard
        href={`/doctor/visits/${a.id}`}
        name={world.patient(a.patientId)!.name}
        sub={needsLink(a) ? "Needs a meeting link" : a.referralId ? "Referred to you" : "Booked without a referral"}
        startsAt={a.startsAt}
        isOnline={a.isOnline}
        status={statusOf({ appointment: a })}
        attention={attention || needsLink(a)}
      />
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
