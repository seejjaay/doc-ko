import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckIn } from "@/components/checkin";
import { MessageLink } from "@/components/message-link";
import { PageHead, Progress, Timeline } from "@/components/ui";
import { OutsideToggle } from "@/components/visit-actions";
import { VisitCard } from "@/components/visit-card";
import { requireUser } from "@/lib/auth";
import { patientThread } from "@/lib/chat";
import { day, peso } from "@/lib/format";
import { loadDemo, loadHistory } from "@/lib/queries";
import { checkInDue, statusOf, URGENCY_LABEL } from "@/lib/rules";

export const metadata = { title: "Your referral" };

export default async function PatientReferral({ params, searchParams }: PageProps<"/patient/[id]">) {
  const { user, demo } = await requireUser("patient");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const world = await loadDemo(demo, user);
  const referral = world.referrals.find((r) => r.id === id) ?? redirect("/patient");

  const status = statusOf(referral);
  const referrer = world.doctor(referral.referrerId)!;
  const recommended = world.doctor(referral.recommendedDoctorId);
  const visit = referral.appointment;
  const doctor = world.doctor(visit?.doctorId ?? null);
  const showCheckIn =
    status === "to_book" && !referral.outsideAt && (query.checkin === "1" || !!referral.blocker || checkInDue(referral.createdAt, world.now));

  return (
    <>
      <PageHead title={referral.specialty} back={{ href: "/patient", label: "home" }} status={status} />
      <div className="page-wide split">
      <div>
      <Progress status={status} />

      <dl className="card rows mt-6">
        <div><dt>Referred by</dt><dd>{referrer.name}, {day(referral.createdAt)}</dd></div>
        <div><dt>Reason</dt><dd>{referral.reason}</dd></div>
        <div><dt>Urgency</dt><dd>{URGENCY_LABEL[referral.urgency]}</dd></div>
        <div>
          <dt>Recommended specialist</dt>
          <dd>{recommended ? `${recommended.name}, ${peso(recommended.feePhp)}` : "No recommendation. You choose."}</dd>
        </div>
      </dl>

      {visit && doctor && <VisitCard visit={visit} doctor={doctor} />}
      {visit?.note && doctor && <p className="card mt-6 font-bold">{doctor.name} sent a note back to {referrer.name}.</p>}
      </div>

      <div className="side mt-8">
      {status === "to_book" && (
        <>
          {referral.outsideAt ? (
            <div className="card mt-8">
              <h2>You&apos;ve chosen your own doctor</h2>
              <p className="mt-2">Bring your referral letter to your visit. We&apos;ve let {referrer.name} know.</p>
            </div>
          ) : (
            <Link href={`/patient/${referral.id}/book`} className="btn btn-primary mt-8 w-full">Choose a doctor and time</Link>
          )}
          {showCheckIn && <CheckIn demo={world} referral={referral} />}
          {!showCheckIn && !referral.outsideAt && (
            <div className="mt-8 rounded-2xl bg-butter-tint p-5">
              <p className="text-small">
                Doc-Ko checks in when a referral stays unbooked for three days. For the demo, you don&apos;t have to wait.
              </p>
              <Link href={`/patient/${referral.id}?checkin=1`} className="btn btn-small mt-3" scroll={false}>
                Demo: skip ahead 3 days
              </Link>
            </div>
          )}
          <div className="card mt-8">
            <h3>Prefer a doctor somewhere else?</h3>
            <p className="mt-2 text-small text-muted">
              Take your referral letter to any doctor you trust. You book that visit with them directly, so their notes won&apos;t come back through Doc-Ko.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/patient/${referral.id}/letter`} className="btn btn-small">View referral letter</Link>
              <OutsideToggle referralId={referral.id} outside={Boolean(referral.outsideAt)} />
            </div>
          </div>
        </>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <MessageLink thread={patientThread(user.id, referrer.id)} name={referrer.name} />
        {doctor && doctor.id !== referrer.id && <MessageLink thread={patientThread(user.id, doctor.id)} name={doctor.name} />}
      </div>

      </div>

      <div>
      <Timeline entries={await loadHistory(demo, { referralId: referral.id })} />
      </div>
      </div>
    </>
  );
}
