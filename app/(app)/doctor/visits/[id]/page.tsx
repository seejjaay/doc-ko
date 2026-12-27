import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageLink } from "@/components/message-link";
import { PageHead, Timeline, visitTime } from "@/components/ui";
import { peso } from "@/lib/format";
import { CancelVisit, MeetingLinkForm, NoteForm, SeenButton } from "@/components/visit-actions";
import { requireUser } from "@/lib/auth";
import { doctorThread, patientThread } from "@/lib/chat";
import { loadDemo, loadHistory } from "@/lib/queries";
import { sharedWith, statusOf } from "@/lib/rules";

export const metadata = { title: "Visit" };

export default async function DoctorVisit({ params }: PageProps<"/doctor/visits/[id]">) {
  const { user, demo } = await requireUser("doctor");
  const { id } = await params;
  const world = await loadDemo(demo, user);
  const visit = world.appointments.find((a) => a.id === id) ?? redirect("/doctor");

  const referral = world.received.find((r) => r.id === visit.referralId);
  const patient = world.patient(visit.patientId)!;
  const referrer = referral && world.doctor(referral.referrerId);
  const status = statusOf({ appointment: visit });

  // Only what was sent is rendered, so nothing else ever reaches this browser.
  const shared = sharedWith(visit, referral?.reason);
  // History lines carry no health details, so the doctor can see the story of this visit.
  const history = (await loadHistory(demo, { appointmentId: visit.id }));

  return (
    <>
      <PageHead
        title={patient.name}
        back={{ href: "/doctor", label: "visits" }}
        status={status}
        sub={<>{visitTime(visit.startsAt, visit.isOnline)}. {referrer ? `Referred by ${referrer.name}.` : "Booked without a referral."}</>}
      />

      <div className="page-wide split">
      <div>
      <section className="card">
        <h2>Sent for this visit</h2>
        {shared.reason || shared.note ? (
          <dl className="rows mt-4">
            {shared.reason && <div><dt>Reason for the visit, from {referrer?.name}</dt><dd>{shared.reason}</dd></div>}
            {shared.note && <div><dt>Note from the patient</dt><dd className="whitespace-pre-line">{shared.note}</dd></div>}
          </dl>
        ) : (
          <p className="mt-2">Nothing extra was sent.</p>
        )}
        {visit.payment && <p className="mt-4 text-small text-muted">{peso(visit.payment.amountPhp)} paid online (demo).</p>}
      </section>
      </div>

      <div className="side mt-6">
      <div>
        {visit.isOnline && !visit.seenAt && <MeetingLinkForm key={visit.meetingUrl ?? ""} appointmentId={visit.id} current={visit.meetingUrl} />}
        {!visit.seenAt && (
          <div className="flex flex-wrap gap-3">
            <SeenButton appointmentId={visit.id} />
            <CancelVisit appointmentId={visit.id} paid={visit.payment?.amountPhp} />
          </div>
        )}
        {visit.seenAt && referrer && !visit.note && <NoteForm appointmentId={visit.id} referrer={referrer.name} />}
        {visit.note && (
          <section className="card">
            <h2>Your note to {referrer?.name}</h2>
            <p className="mt-2 whitespace-pre-line">{visit.note}</p>
          </section>
        )}
        {visit.seenAt && !referrer && <p className="card">There&apos;s no referring doctor, so there&apos;s no note to send back.</p>}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <MessageLink thread={patientThread(patient.id, user.id)} name={patient.name} />
        {referral && referrer && <MessageLink thread={doctorThread(referral.id, user.id)} name={referrer.name} />}
      </div>

      {visit.seenAt && (
        <Link href={`/doctor/referrals/new?patient=${patient.id}`} className="btn mt-4 w-full">
          Refer to another doctor
        </Link>
      )}

      </div>

      <div>
      <Timeline entries={history} />
      </div>
      </div>
    </>
  );
}
