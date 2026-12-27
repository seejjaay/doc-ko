import { redirect } from "next/navigation";
import { MessageLink } from "@/components/message-link";
import { PageHead, Progress, Timeline, visitTime } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { doctorThread, patientThread } from "@/lib/chat";
import { day, when } from "@/lib/format";
import { loadDemo, loadHistory } from "@/lib/queries";
import { BLOCKER_LABEL, statusOf, URGENCY_LABEL } from "@/lib/rules";

export const metadata = { title: "Referral status" };

export default async function DoctorReferral({ params }: PageProps<"/doctor/referrals/[id]">) {
  const { user, demo } = await requireUser("doctor");
  const { id } = await params;
  const world = await loadDemo(demo, user);
  const referral = world.referrals.find((r) => r.id === id) ?? redirect("/doctor/referrals");

  const status = statusOf(referral);
  const patient = world.patient(referral.patientId)!;
  const recommended = world.doctor(referral.recommendedDoctorId);
  const visit = referral.appointment;
  const doctor = world.doctor(visit?.doctorId ?? null);
  const blocker = referral.blocker;
  const visitHeading = status === "booked" ? "Booked with" : "Seen by";

  return (
    <>
      <PageHead title={patient.name} back={{ href: "/doctor/referrals", label: "referrals" }} status={status} />
      <div className="page-wide split">
      <div>
      <Progress status={status} />

      {visit?.note && doctor && (
        <section className="card mt-6 !border-sky !bg-sky-tint">
          <h2>Note from {doctor.name}</h2>
          <p className="mt-2 whitespace-pre-line">{visit.note}</p>
          <p className="mt-2 text-small text-muted">Received {when(visit.noteAt!)}</p>
        </section>
      )}
      {blocker && (
        <section className={`card mt-6 ${status === "to_book" ? "card-attention" : ""}`}>
          <h2>{status === "to_book" ? "What's stopping them" : "What was in the way"}</h2>
          <p className="mt-2 font-bold">{BLOCKER_LABEL[blocker.reason]}</p>
        </section>
      )}

      {visit && doctor && (
        <section className="card mt-6">
          <h2>{visitHeading} {doctor.name}</h2>
          <p className="mt-2">{visitTime(visit.startsAt, visit.isOnline)}</p>
          {doctor.id !== referral.recommendedDoctorId && recommended && (
            <p className="text-muted">The patient chose a different specialist from your recommendation.</p>
          )}
        </section>
      )}
      {!visit && referral.outsideAt && (
        <p className="card mt-6">{patient.name} chose to see their own doctor, so no note will come back through Doc-Ko.</p>
      )}

      </div>

      <div className="side mt-6">
      <dl className="card rows mt-6">
        <div><dt>Specialty</dt><dd>{referral.specialty}</dd></div>
        <div><dt>Reason</dt><dd>{referral.reason}</dd></div>
        <div><dt>Urgency</dt><dd>{URGENCY_LABEL[referral.urgency]}</dd></div>
        <div><dt>You recommended</dt><dd>{recommended?.name ?? "No one in particular"}</dd></div>
        <div><dt>Online visit</dt><dd>{referral.onlineAllowed ? "Allowed" : "Not allowed"}</dd></div>
        <div><dt>Sent</dt><dd>{day(referral.createdAt)}</dd></div>
      </dl>

      <div className="mt-6 flex flex-wrap gap-2">
        <MessageLink thread={patientThread(patient.id, user.id)} name={patient.name} />
        {doctor && <MessageLink thread={doctorThread(referral.id, doctor.id)} name={doctor.name} />}
      </div>

      </div>

      <div>
      <Timeline entries={await loadHistory(demo, { referralId: referral.id })} />
      </div>
      </div>
    </>
  );
}
