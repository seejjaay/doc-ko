import { redirect } from "next/navigation";
import { MessageLink } from "@/components/message-link";
import { PageHead, Timeline } from "@/components/ui";
import { VisitCard } from "@/components/visit-card";
import { requireUser } from "@/lib/auth";
import { patientThread } from "@/lib/chat";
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
      <PageHead title={doctor.specialty} back={{ href: "/patient", label: "home" }} status={statusOf({ appointment: visit })} />
      <div className="page-wide split">
      <div>
      <VisitCard visit={visit} doctor={doctor} />
      </div>
      <div className="side mt-6">
        <MessageLink thread={patientThread(user.id, doctor.id)} name={doctor.name} />
      </div>
      <div>
      <Timeline entries={await loadHistory(demo, { appointmentId: visit.id })} />
      </div>
      </div>
    </>
  );
}
