import { redirect } from "next/navigation";
import { Back, Stamp, visitTime } from "@/components/parts";
import { NoteForm, SeenButton } from "@/components/specialist-controls";
import { requireDemo } from "@/lib/demo";
import { loadDemo } from "@/lib/queries";
import { pickApproved, SHARE_FIELDS, statusOf, URGENCY_LABEL } from "@/lib/rules";

export const metadata = { title: "Visit" };

export default async function SpecialistVisit({ params }: PageProps<"/specialist/[id]">) {
  const demo = await requireDemo();
  const { id } = await params;
  const world = await loadDemo(demo);
  const visit = world.appointments.find((a) => a.id === id) ?? redirect("/specialist");

  const referral = world.referrals.find((r) => r.id === visit.referralId);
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

  return (
    <>
      <Back href={`/specialist?as=${visit.doctorId}`}>All bookings</Back>
      <div className="flex items-start justify-between gap-3">
        <h1>{patient.name}</h1>
        <Stamp status={status} />
      </div>
      <p className="mt-2">{visitTime(visit.startsAt, visit.isOnline)}</p>
      <p className="text-ink-soft">{referrer ? `Referred by ${referrer.name}` : "Booked without a referral"}</p>

      <div className="stack copy-specialist mt-4">
        <div className="slip">
          <h2>Shared by the patient</h2>
          {shared.length ? (
            <dl className="lines mt-2">
              {shared.map((s) => (
                <div key={s.id}><dt>{s.label}</dt><dd>{s.value}</dd></div>
              ))}
            </dl>
          ) : (
            <p className="mt-2">The patient shared no health details.</p>
          )}
          {withheld.length > 0 && (
            <p className="mt-3 text-small">Not shared: {withheld.map((f) => f.label.toLowerCase()).join(", ")}.</p>
          )}
        </div>
      </div>

      <div className="mt-6">
        {!visit.seenAt && <SeenButton appointmentId={visit.id} />}
        {visit.seenAt && referrer && !visit.note && <NoteForm appointmentId={visit.id} referrer={referrer.name} />}
        {visit.note && (
          <section className="sheet">
            <h2>Your note to {referrer?.name}</h2>
            <p className="mt-2 whitespace-pre-line">{visit.note}</p>
          </section>
        )}
        {visit.seenAt && !referrer && <p>There&apos;s no referring doctor, so there&apos;s no note to send back.</p>}
      </div>
    </>
  );
}
