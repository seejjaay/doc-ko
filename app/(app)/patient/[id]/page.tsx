import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckIn } from "@/components/checkin";
import { OutsideLink } from "@/components/outside-link";
import { PageHead, Progress, Timeline } from "@/components/ui";
import { VisitCard } from "@/components/visit-card";
import { requireUser } from "@/lib/auth";
import { day, peso } from "@/lib/format";
import { loadDemo, loadHistory } from "@/lib/queries";
import { checkInDue, linkState, statusOf, URGENCY_LABEL } from "@/lib/rules";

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
  const patient = world.patient(user.id)!;
  const outsideReply = referral.links.find((l) => l.repliedAt);
  const activeLink = referral.links.find((l) => linkState(l, world.now) === "active");
  const showCheckIn =
    status === "to_book" && (query.checkin === "1" || !!referral.blocker || checkInDue(referral.createdAt, world.now));

  return (
    <>
      <PageHead title={referral.specialty} back={{ href: "/patient", label: "home" }} status={status} />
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
      {!visit && outsideReply && (
        <p className="card mt-6 font-bold">
          {outsideReply.replyName} replied through your secure link, and {referrer.name} can read it.
        </p>
      )}

      {status === "to_book" && (
        <>
          <Link href={`/patient/${referral.id}/book`} className="btn btn-primary mt-8 w-full">Choose a doctor and time</Link>
          {showCheckIn ? (
            <CheckIn demo={world} referral={referral} />
          ) : (
            <div className="mt-8 rounded-2xl bg-butter-tint p-5">
              <p className="text-small">
                Doc-Ko checks in when a referral stays unbooked for three days. For the demo, you don&apos;t have to wait.
              </p>
              <Link href={`/patient/${referral.id}?checkin=1`} className="btn btn-small mt-3" scroll={false}>
                Demo: skip ahead 3 days
              </Link>
            </div>
          )}
          <OutsideLink
            referralId={referral.id}
            health={{ reason: referral.reason, history: patient.history, medications: patient.medications, allergies: patient.allergies }}
            active={activeLink ? { id: activeLink.id, expiresAt: activeLink.expiresAt, approvedFields: activeLink.approvedFields } : null}
          />
        </>
      )}

      <Timeline entries={await loadHistory(demo, { referralId: referral.id })} />
    </>
  );
}
