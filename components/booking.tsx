"use client";

import { useEffect, useRef, useState } from "react";
import { bookAppointment } from "@/app/actions";
import { peso, when } from "@/lib/format";
import { SHARE_FIELDS, sortOptions } from "@/lib/rules";
import type { Option, ShareField, SortKey } from "@/lib/types";
import { useAction } from "./actions-ui";
import { DoctorFacts, visitTime } from "./parts";
import { ShareChecklist } from "./share-checklist";

export function BookingPicker(props: {
  referralId: string | null;
  patientId: string;
  options: Option[];
  recommendedId: string | null;
  recommendedBy?: string;
  health: Record<ShareField, string>;
  initialSlotId: string | null;
}) {
  const { referralId, options, recommendedId } = props;
  const [sort, setSort] = useState<SortKey>(recommendedId ? "recommended" : "cost");
  const [slotId, setSlotId] = useState(props.initialSlotId);
  const [fields, setFields] = useState<ShareField[]>([]);
  const [visitReason, setVisitReason] = useState("");
  const [showAll, setShowAll] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const { run, pending } = useAction();

  const chosen = options.find((o) => o.slots.some((s) => s.id === slotId));
  const slot = chosen?.slots.find((s) => s.id === slotId);

  useEffect(() => {
    if (!slot?.id) return;
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [slot?.id]);

  if (chosen && slot) {
    const health = { ...props.health };
    if (!referralId) health.reason = visitReason.trim() || "Nothing written yet.";
    return (
      <section className="mt-5">
        <button type="button" className="btn btn-small" onClick={() => setSlotId(null)}>
          Choose a different time
        </button>
        <h2 ref={heading} tabIndex={-1} className="mt-4">
          Choose what {chosen.doctor.name} can see
        </h2>
        <p className="mt-1">
          {visitTime(slot.startsAt, slot.isOnline)}. Estimated fee {peso(chosen.doctor.feePhp)}.
        </p>

        {!referralId && (
          <div className="mt-4">
            <label className="label" htmlFor="visit-reason">What is the visit for? (optional)</label>
            <textarea
              id="visit-reason"
              className="field"
              rows={2}
              maxLength={500}
              value={visitReason}
              onChange={(e) => setVisitReason(e.target.value)}
            />
          </div>
        )}

        <ShareChecklist values={health} selected={fields} onChange={setFields} />
        <p className="mt-3 text-small">Your name and appointment time are always included.</p>
        <button
          type="button"
          className="btn btn-primary mt-4 w-full"
          disabled={pending}
          onClick={() =>
            run(() =>
              bookAppointment({ referralId, patientId: props.patientId, slotId: slot.id, fields, visitReason }),
            )
          }
        >
          {pending
            ? "Booking"
            : fields.length
              ? `Book and share ${fields.length} of ${SHARE_FIELDS.length} details`
              : "Book and share no health details"}
        </button>
      </section>
    );
  }

  return (
    <section className="mt-4">
      {slotId && <p role="status" className="sheet mb-4 font-bold">That time is no longer open. Pick another.</p>}
      <label className="label" htmlFor="sort">Sort specialists by</label>
      <select id="sort" className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
        {recommendedId && <option value="recommended">Recommended first</option>}
        <option value="cost">Lowest estimated fee</option>
        <option value="soonest">Soonest open time</option>
        <option value="distance">Closest</option>
      </select>

      <ul className="mt-4 grid gap-3">
        {sortOptions(options, sort, recommendedId).map(({ doctor, slots }) => {
          const all = showAll.includes(doctor.id);
          return (
            <li key={doctor.id} className="sheet">
              <DoctorFacts
                doctor={doctor}
                recommendedBy={doctor.id === recommendedId ? props.recommendedBy : undefined}
              />
              {slots.length ? (
                <ul className="mt-3 flex flex-wrap gap-2" aria-label={`Open times for ${doctor.name}`}>
                  {(all ? slots : slots.slice(0, 4)).map((s) => (
                    <li key={s.id}>
                      <button type="button" className="btn btn-small" onClick={() => setSlotId(s.id)}>
                        {when(s.startsAt)}
                        {s.isOnline && ", online"}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2">No open times in the next two weeks.</p>
              )}
              {!all && slots.length > 4 && (
                <button
                  type="button"
                  className="mt-2 cursor-pointer text-small underline"
                  onClick={() => setShowAll([...showAll, doctor.id])}
                >
                  Show {slots.length - 4} more times
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
