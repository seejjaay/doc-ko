import { redirect } from "next/navigation";
import { PageHead, Timeline } from "@/components/ui";
import { VisitCard } from "@/components/visit-card";
import { requireUser } from "@/lib/auth";
import { loadDemo, loadHistory } from "@/lib/queries";
import { statusOf } from "@/lib/rules";

export const metadata = { title: "Your visit" };

export default async function PatientVisit({ params }: PageProps<"/patient/visits/[id]">) {
  const { user, demo } = await requireUser("patient");
  const { id } = await params;
  const world = await loadDemo(demo, user);
  const visit = world.appointments.find((a) => a.id === id) ?? redirect("/patient");
  if (visit.referralId) redirect(`/patient/${visit.referralId}`);
  const doctor = world.doctor(visit.doctorId)!;

  return (
    <>
      <PageHead title={doctor.specialty} back={{ href: "/patient", label: "home" }} status={statusOf({ appointment: visit, links: [] })} />
      <VisitCard visit={visit} doctor={doctor} />
      <Timeline entries={await loadHistory(demo, { appointmentId: visit.id })} />
    </>
  );
}
