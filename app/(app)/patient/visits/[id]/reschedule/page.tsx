import { redirect } from "next/navigation";
import { PageHead, visitTime } from "@/components/ui";
import { MoveVisit } from "@/components/visit-actions";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";

export const metadata = { title: "Change time" };

export default async function Reschedule({ params }: PageProps<"/patient/visits/[id]/reschedule">) {
  const { user, demo } = await requireUser("patient");
  const { id } = await params;
  const world = await loadDemo(demo, user);
  const visit = world.appointments.find((a) => a.id === id) ?? redirect("/patient");
  const back = visit.referralId ? `/patient/${visit.referralId}` : `/patient/visits/${visit.id}`;
  if (visit.seenAt) redirect(back);
  const doctor = world.doctor(visit.doctorId)!;
  const referral = world.referrals.find((r) => r.id === visit.referralId);
  const slots = world.open(referral ? referral.onlineAllowed : true).filter((s) => s.doctorId === visit.doctorId);

  return (
    <>
      <PageHead
        title="Change time"
        back={{ href: back, label: "your visit" }}
        sub={`Now ${visitTime(visit.startsAt, visit.isOnline)} with ${doctor.name}. The doctor confirms the new time, and what you shared stays the same.`}
      />
      <MoveVisit appointmentId={visit.id} slots={slots} />
    </>
  );
}
