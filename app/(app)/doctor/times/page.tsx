import { Schedule } from "@/components/schedule";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { dateKey } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { statusOf } from "@/lib/rules";

export const metadata = { title: "Schedule" };

export default async function DoctorSchedule() {
  const { user, demo } = await requireUser("doctor");
  const world = await loadDemo(demo, user);
  const today = dateKey(world.now);

  // Every visit, plus the times still open from now on.
  const entries = world.slots
    .filter((s) => s.doctorId === user.id)
    .flatMap((s) => {
      const visit = world.appointments.find((a) => a.slotId === s.id);
      if (!visit && new Date(s.startsAt) <= world.now) return [];
      return [{
        slotId: s.id,
        startsAt: s.startsAt,
        isOnline: s.isOnline,
        visit: visit
          ? { id: visit.id, patient: world.patient(visit.patientId)!.name, status: statusOf({ appointment: visit, links: [] }) }
          : null,
      }];
    });

  return (
    <>
      <PageHead title="Your schedule" sub="Patients can book any open time." />
      <Schedule entries={entries} today={today} last={dateKey(new Date(world.now.getTime() + 59 * 86_400_000))} />
    </>
  );
}
