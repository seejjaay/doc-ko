import { redirect } from "next/navigation";
import { AnswerForm } from "@/components/doctor-forms";
import { Back, Stamp, StatusTrack, visitTime } from "@/components/parts";
import { requireDemo } from "@/lib/demo";
import { day, when } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { BLOCKER_LABEL, isOutside, statusOf, URGENCY_LABEL } from "@/lib/rules";

export const metadata = { title: "Referral status" };

export default async function DoctorReferral({ params }: PageProps<"/doctor/[id]">) {
  const demo = await requireDemo();
  const { id } = await params;
  const world = await loadDemo(demo);
  const referral = world.referrals.find((r) => r.id === id) ?? redirect("/doctor");

  const status = statusOf(referral);
  const patient = world.patient(referral.patientId)!;
  const recommended = world.doctor(referral.recommendedDoctorId);
  const visit = referral.appointment;
  const doctor = world.doctor(visit?.doctorId ?? null);
  const blocker = referral.blocker;
  const outsideReply = referral.links.find((l) => l.repliedAt);

  return (
    <>
      <Back href="/doctor">All referrals</Back>
      <div className="flex items-start justify-between gap-3">
        <h1>{patient.name}</h1>
        <Stamp status={status} />
      </div>

      <div className="stack copy-doctor mt-4">
        <dl className="slip lines">
          <div><dt>Specialty</dt><dd>{referral.specialty}</dd></div>
          <div><dt>Reason</dt><dd>{referral.reason}</dd></div>
          <div><dt>Urgency</dt><dd>{URGENCY_LABEL[referral.urgency]}</dd></div>
          <div><dt>You recommended</dt><dd>{recommended?.name ?? "No one in particular"}</dd></div>
          <div><dt>Online visit</dt><dd>{referral.onlineAllowed ? "Allowed" : "Not allowed"}</dd></div>
          <div><dt>Sent</dt><dd>{day(referral.createdAt)}</dd></div>
        </dl>
      </div>

      <div className="mt-6">
        <StatusTrack status={status} />
      </div>

      {blocker && (
        <section className="sheet mt-6">
          <h2>{status === "to_book" ? "What's stopping them" : "What was in the way"}</h2>
          <p className="mt-2 font-bold">{BLOCKER_LABEL[blocker.reason]}</p>
          {blocker.question && (
            <>
              <p className="mt-3">&quot;{blocker.question}&quot;</p>
              {blocker.answer ? (
                <p className="mt-2 text-ink-soft">You answered: {blocker.answer}</p>
              ) : (
                <AnswerForm referralId={referral.id} />
              )}
            </>
          )}
        </section>
      )}

      {visit && doctor && (
        <section className="sheet mt-6">
          <h2>{status === "booked" ? "Booked with" : "Seen by"} {doctor.name}</h2>
          <p className="mt-2">{visitTime(visit.startsAt, visit.isOnline)}</p>
          {doctor.id !== referral.recommendedDoctorId && recommended && (
            <p className="text-ink-soft">The patient chose a different specialist from your recommendation.</p>
          )}
        </section>
      )}

      {visit?.note && doctor && (
        <section className="stack copy-specialist mt-6">
          <div className="slip">
            <h2>Note from {doctor.name}</h2>
            <p className="mt-2 whitespace-pre-line">{visit.note}</p>
            <p className="mt-2 text-small">Received {when(visit.noteAt!)}</p>
          </div>
        </section>
      )}

      {!visit && outsideReply && (
        <section className="stack copy-specialist mt-6">
          <div className="slip">
            <h2>Reply from an outside doctor</h2>
            <p className="mt-2 whitespace-pre-line">{outsideReply.reply}</p>
            <p className="mt-2 text-small">
              Signed &quot;{outsideReply.replyName}&quot;, {when(outsideReply.repliedAt!)}. Doc-Ko has not checked who sent it.
            </p>
          </div>
        </section>
      )}

      {!visit && !outsideReply && isOutside(referral, world.now) && (
        <p className="sheet mt-6">{patient.name} is arranging this with a doctor outside the network.</p>
      )}
    </>
  );
}
