import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckIn } from "@/components/checkin";
import { OutsideLink } from "@/components/outside-link";
import { Back, Stamp, StatusTrack, visitTime } from "@/components/parts";
import { requireDemo } from "@/lib/demo";
import { day, peso } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { checkInDue, linkState, SHARE_FIELDS, statusOf, URGENCY_LABEL } from "@/lib/rules";

export const metadata = { title: "Your referral" };

export default async function PatientReferral({ params, searchParams }: PageProps<"/patient/[id]">) {
  const demo = await requireDemo();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const world = await loadDemo(demo);
  const referral = world.referrals.find((r) => r.id === id) ?? redirect("/patient");

  const status = statusOf(referral);
  const referrer = world.doctor(referral.referrerId)!;
  const recommended = world.doctor(referral.recommendedDoctorId);
  const visit = referral.appointment;
  const doctor = world.doctor(visit?.doctorId ?? null);
  const outsideReply = referral.links.find((l) => l.repliedAt);
  const activeLink = referral.links.find((l) => linkState(l, world.now) === "active");
  const patient = world.patient(referral.patientId)!;
  const showCheckIn =
    status === "to_book" && (query.checkin === "1" || !!referral.blocker || checkInDue(referral.createdAt, world.now));

  return (
    <>
      <Back href={`/patient?as=${referral.patientId}`}>All referrals</Back>
      <div className="flex items-start justify-between gap-3">
        <h1>{referral.specialty}</h1>
        <Stamp status={status} />
      </div>

      <div className="stack copy-patient mt-4">
        <dl className="slip lines">
          <div><dt>Referred by</dt><dd>{referrer.name}, {day(referral.createdAt)}</dd></div>
          <div><dt>Reason</dt><dd>{referral.reason}</dd></div>
          <div><dt>Urgency</dt><dd>{URGENCY_LABEL[referral.urgency]}</dd></div>
          <div>
            <dt>Recommended specialist</dt>
            <dd>{recommended ? `${recommended.name}, ${peso(recommended.feePhp)}` : "No recommendation. You choose."}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-6">
        <StatusTrack status={status} />
      </div>

      {visit && doctor && (
        <section className="sheet mt-6">
          <h2>Your visit</h2>
          <p className="mt-2 font-bold">{doctor.name}</p>
          <p>{visitTime(visit.startsAt, visit.isOnline)}</p>
          {!visit.isOnline && <p className="text-ink-soft">{doctor.area}</p>}
          <p className="mt-2">
            {visit.approvedFields.length
              ? `You shared: ${SHARE_FIELDS.filter((f) => visit.approvedFields.includes(f.id)).map((f) => f.label.toLowerCase()).join(", ")}.`
              : "You shared no health details."}
          </p>
          {visit.note && <p className="mt-2 font-bold">{doctor.name} sent a note back to {referrer.name}.</p>}
        </section>
      )}

      {!visit && outsideReply && (
        <p className="sheet mt-6 font-bold">
          {outsideReply.replyName} replied through your secure link, and {referrer.name} can read it.
        </p>
      )}

      {status === "to_book" && (
        <>
          <Link href={`/patient/${referral.id}/book`} className="btn btn-primary mt-6 w-full">
            Compare specialists and book
          </Link>
          {showCheckIn ? (
            <CheckIn demo={world} referral={referral} />
          ) : (
            <div className="mt-6 rounded-md border-2 border-dashed border-ink p-4">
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
            health={{
              reason: referral.reason,
              history: patient.history,
              medications: patient.medications,
              allergies: patient.allergies,
            }}
            active={
              activeLink
                ? { id: activeLink.id, expiresAt: activeLink.expiresAt, approvedFields: activeLink.approvedFields }
                : null
            }
          />
        </>
      )}
    </>
  );
}
