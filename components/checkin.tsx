import Link from "next/link";
import type { Demo } from "@/lib/queries";
import { optionsFor, scheduleSummary, suggest } from "@/lib/rules";
import type { Referral } from "@/lib/types";
import { QuestionForm, ReasonButtons } from "./checkin-controls";
import { DoctorFacts, visitTime } from "./ui";

/** "What's stopping you?" Server-rendered so only the patient's own page holds the suggestions. */
export function CheckIn({ demo, referral }: { demo: Demo; referral: Referral }) {
  const referrer = demo.doctor(referral.referrerId)!;
  const reason = referral.blocker?.reason;
  const open = demo.open(referral.onlineAllowed);
  const result =
    reason && reason !== "nervous"
      ? suggest(reason, optionsFor(referral.specialty, demo.doctors.filter((d) => d.id !== referral.referrerId), open), {
          recommendedId: referral.recommendedDoctorId,
          onlineAllowed: referral.onlineAllowed,
        })
      : null;

  return (
    <section className="mt-10" aria-labelledby="checkin-title">
      <div className="rounded-3xl bg-butter-tint p-5">
        <p className="text-small">Still need to see a specialist for {referral.specialty.toLowerCase()}?</p>
        <h2 id="checkin-title" className="!text-card">What&apos;s stopping you?</h2>
        <ReasonButtons referralId={referral.id} selected={reason ?? null} />
      </div>

      {result && (
        <div className="mt-6">
          <h3>{result.headline}</h3>
          <ul className="mt-4 grid gap-4">
            {result.options.map(({ doctor, slots }) => (
              <li key={doctor.id} className="card">
                <DoctorFacts
                  doctor={doctor}
                  schedule={scheduleSummary(open.filter((s) => s.doctorId === doctor.id))}
                  recommendedBy={doctor.id === referral.recommendedDoctorId ? referrer.name : undefined}
                  profileHref={`/patient/doctors/${doctor.id}?from=${referral.id}`}
                />
                {slots.length ? (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {slots.slice(0, 3).map((slot) => (
                      <li key={slot.id}>
                        <Link href={`/patient/${referral.id}/book?slot=${slot.id}`} className="btn btn-small">
                          {visitTime(slot.startsAt, slot.isOnline)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-small">No open times right now.</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {reason === "nervous" && (
        <div className="card mt-6">
          {referral.blocker?.question && (
            <dl className="rows mb-5">
              <div><dt>You asked</dt><dd>{referral.blocker.question}</dd></div>
              <div><dt>{referrer.name} answered</dt><dd>{referral.blocker.answer ?? "Waiting for an answer."}</dd></div>
            </dl>
          )}
          <QuestionForm referralId={referral.id} referrer={referrer.name} asked={!!referral.blocker?.question} />
          <p className="mt-3 text-small text-muted">
            Doc-Ko gives no medical advice. In an emergency, go to the nearest emergency room.
          </p>
        </div>
      )}
    </section>
  );
}
