import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHead, Timeline, visitTime } from "@/components/ui";
import { CancelVisit, ConfirmOrDecline, NoteForm, SeenButton } from "@/components/visit-actions";
import { requireUser } from "@/lib/auth";
import { loadDemo, loadHistory } from "@/lib/queries";
import { pickApproved, SHARE_FIELDS, statusOf, URGENCY_LABEL } from "@/lib/rules";

export const metadata = { title: "Visit" };

export default async function DoctorVisit({ params }: PageProps<"/doctor/visits/[id]">) {
  const { user, demo } = await requireUser("doctor");
  const { id } = await params;
  const world = await loadDemo(demo, user);
  const visit = world.appointments.find((a) => a.id === id) ?? redirect("/doctor");

  const referral = world.received.find((r) => r.id === visit.referralId);
  const patient = world.patient(visit.patientId)!;
  const referrer = referral && world.doctor(referral.referrerId);
  const status = statusOf({ appointment: visit, links: [] });

  // Only approved values are rendered, so nothing else ever reaches this browser.
  const shared = pickApproved(visit.approvedFields, {
    reason: referral ? `${referral.reason} (Urgency: ${URGENCY_LABEL[referral.urgency]})` : visit.visitReason || "Nothing written.",
    history: patient.history,
    medications: patient.medications,
    allergies: patient.allergies,
  });
  const withheld = SHARE_FIELDS.filter((f) => !visit.approvedFields.includes(f.id));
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

      <section className="card">
        <h2>Shared by the patient</h2>
        {shared.length ? (
          <dl className="rows mt-4">
            {shared.map((s) => (
              <div key={s.id}><dt>{s.label}</dt><dd>{s.value}</dd></div>
            ))}
          </dl>
        ) : (
          <p className="mt-2">The patient shared no health details.</p>
        )}
        {withheld.length > 0 && (
          <p className="mt-4 text-small text-muted">Not shared: {withheld.map((f) => f.label.toLowerCase()).join(", ")}.</p>
        )}
      </section>

      <div className="mt-6">
        {status === "booked" && <ConfirmOrDecline appointmentId={visit.id} />}
        {status === "confirmed" && (
          <div className="flex flex-wrap gap-3">
            <SeenButton appointmentId={visit.id} />
            <CancelVisit appointmentId={visit.id} />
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

      {visit.seenAt && (
        <Link href={`/doctor/referrals/new?patient=${patient.id}`} className="btn mt-4 w-full">
          Refer to another doctor
        </Link>
      )}

      <Timeline entries={history} />
    </>
  );
}
