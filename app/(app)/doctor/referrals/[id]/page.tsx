import { redirect } from "next/navigation";
import { AnswerForm } from "@/components/doctor-forms";
import { PageHead, Progress, Timeline, visitTime } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { day, when } from "@/lib/format";
import { loadDemo, loadHistory } from "@/lib/queries";
import { BLOCKER_LABEL, isOutside, statusOf, URGENCY_LABEL } from "@/lib/rules";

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
  const outsideReply = referral.links.find((l) => l.repliedAt);
  const visitHeading = status === "booked" ? "Waiting for confirmation from" : status === "confirmed" ? "Confirmed with" : "Seen by";

  return (
    <>
      <PageHead title={patient.name} back={{ href: "/doctor/referrals", label: "referrals" }} status={status} />
      <Progress status={status} />

      {visit?.note && doctor && (
        <section className="card mt-6 !border-sky !bg-sky-tint">
          <h2>Note from {doctor.name}</h2>
          <p className="mt-2 whitespace-pre-line">{visit.note}</p>
          <p className="mt-2 text-small text-muted">Received {when(visit.noteAt!)}</p>
        </section>
      )}
      {!visit && outsideReply && (
        <section className="card mt-6 !border-sky !bg-sky-tint">
          <h2>Reply from an outside doctor</h2>
          <p className="mt-2 whitespace-pre-line">{outsideReply.reply}</p>
          <p className="mt-2 text-small text-muted">
            Signed &quot;{outsideReply.replyName}&quot;, {when(outsideReply.repliedAt!)}. Doc-Ko has not checked who sent it.
          </p>
        </section>
      )}

      {blocker && (
        <section className={`card mt-6 ${status === "to_book" ? "card-attention" : ""}`}>
          <h2>{status === "to_book" ? "What's stopping them" : "What was in the way"}</h2>
          <p className="mt-2 font-bold">{BLOCKER_LABEL[blocker.reason]}</p>
          {blocker.question && (
            <>
              <p className="mt-3">&quot;{blocker.question}&quot;</p>
              {blocker.answer ? <p className="mt-2 text-muted">You answered: {blocker.answer}</p> : <AnswerForm referralId={referral.id} />}
            </>
          )}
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
      {!visit && !outsideReply && isOutside(referral, world.now) && (
        <p className="card mt-6">{patient.name} is arranging this with a doctor outside the network.</p>
      )}

      <dl className="card rows mt-6">
        <div><dt>Specialty</dt><dd>{referral.specialty}</dd></div>
        <div><dt>Reason</dt><dd>{referral.reason}</dd></div>
        <div><dt>Urgency</dt><dd>{URGENCY_LABEL[referral.urgency]}</dd></div>
        <div><dt>You recommended</dt><dd>{recommended?.name ?? "No one in particular"}</dd></div>
        <div><dt>Online visit</dt><dd>{referral.onlineAllowed ? "Allowed" : "Not allowed"}</dd></div>
        <div><dt>Sent</dt><dd>{day(referral.createdAt)}</dd></div>
      </dl>

      <Timeline entries={await loadHistory(demo, { referralId: referral.id })} />
    </>
  );
}
