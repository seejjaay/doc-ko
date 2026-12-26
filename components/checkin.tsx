import Link from "next/link";
import type { Demo } from "@/lib/queries";
import { optionsFor, suggest } from "@/lib/rules";
import type { Referral } from "@/lib/types";
import { QuestionForm, ReasonButtons } from "./checkin-controls";
import { DoctorFacts, visitTime } from "./parts";

/** "What's stopping you?" Server-rendered so only the patient's own page holds the suggestions. */
export function CheckIn({ demo, referral }: { demo: Demo; referral: Referral }) {
  const referrer = demo.doctor(referral.referrerId)!;
  const reason = referral.blocker?.reason;
  const result =
    reason && reason !== "nervous"
      ? suggest(reason, optionsFor(referral.specialty, demo.doctors, demo.open(referral.onlineAllowed)), {
          recommendedId: referral.recommendedDoctorId,
          onlineAllowed: referral.onlineAllowed,
        })
      : null;

  return (
    <section className="mt-9" aria-labelledby="checkin-title">
      <p>Still need to see a specialist for {referral.specialty.toLowerCase()}?</p>
      <h2 id="checkin-title">What&apos;s stopping you?</h2>
      <ReasonButtons referralId={referral.id} selected={reason ?? null} />

      {result && (
        <div className="mt-5">
          <h3>{result.headline}</h3>
          <ul className="mt-3 grid gap-3">
            {result.options.map(({ doctor, slots }) => (
              <li key={doctor.id} className="sheet">
                <DoctorFacts
                  doctor={doctor}
                  recommendedBy={doctor.id === referral.recommendedDoctorId ? referrer.name : undefined}
                />
                {slots.length ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {slots.slice(0, 3).map((slot) => (
                      <li key={slot.id}>
                        <Link href={`/patient/${referral.id}/book?slot=${slot.id}`} className="btn btn-small">
                          {visitTime(slot.startsAt, slot.isOnline)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2">No open times in the next two weeks.</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {reason === "nervous" && (
        <div className="sheet mt-5">
          {referral.blocker?.question && (
            <dl className="lines mb-4">
              <div><dt>You asked</dt><dd>{referral.blocker.question}</dd></div>
              <div>
                <dt>{referrer.name} answered</dt>
                <dd>{referral.blocker.answer ?? "Waiting for an answer."}</dd>
              </div>
            </dl>
          )}
          <QuestionForm referralId={referral.id} referrer={referrer.name} asked={!!referral.blocker?.question} />
          <p className="mt-3 text-small">
            Doc-Ko gives no medical advice. In an emergency, go to the nearest emergency room.
          </p>
        </div>
      )}
    </section>
  );
}
