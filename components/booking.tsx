"use client";

import { useEffect, useRef, useState } from "react";
import { bookAppointment } from "@/app/actions";
import { day, peso, when } from "@/lib/format";
import { SHARE_FIELDS, sortOptions } from "@/lib/rules";
import type { Option, ShareField, Slot, SortKey } from "@/lib/types";
import { useAction } from "./actions-ui";
import { ShareChecklist } from "./share-checklist";
import { DoctorFacts, visitTime } from "./ui";

const STEPS = ["Doctor", "Time", "Share"];

/** Three short steps: who, when, then what they may see. */
export function BookingPicker(props: {
  referralId: string | null;
  options: Option[];
  schedules: Record<string, string>;
  recommendedId: string | null;
  recommendedBy?: string;
  health: Record<ShareField, string>;
  initialSlotId: string | null;
  initialDoctorId?: string;
}) {
  const { referralId, options, recommendedId, schedules } = props;
  const initial = options.find((o) => o.slots.some((s) => s.id === props.initialSlotId));
  const asked = options.find((o) => o.doctor.id === props.initialDoctorId && o.slots.length);
  const [doctorId, setDoctorId] = useState((initial ?? asked)?.doctor.id ?? null);
  const [slotId, setSlotId] = useState(initial ? props.initialSlotId : null);
  const [sort, setSort] = useState<SortKey>(recommendedId ? "recommended" : "cost");
  const [fields, setFields] = useState<ShareField[]>([]);
  const [visitReason, setVisitReason] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const { run, pending } = useAction();

  const chosen = options.find((o) => o.doctor.id === doctorId);
  const slot = chosen?.slots.find((s) => s.id === slotId);
  const step = slot ? 2 : chosen ? 1 : 0;

  // Each new step starts at the top, with focus on its heading.
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  const days = new Map<string, Slot[]>();
  for (const s of chosen?.slots ?? []) days.set(day(s.startsAt), [...(days.get(day(s.startsAt)) ?? []), s]);

  return (
    <div className="mt-6">
      <ol className="mb-6 flex gap-2" aria-label="Booking steps">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1" aria-current={i === step ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full ${i <= step ? "bg-primary" : "bg-line"}`} />
            <span className={`mt-1.5 block text-small ${i === step ? "font-extrabold" : "text-muted"}`}>{i + 1}. {label}</span>
          </li>
        ))}
      </ol>

      {slotId && !slot && <p role="status" className="card card-attention mb-4 font-bold">That time is no longer open. Pick another.</p>}

      {step === 0 && (
        <section>
          <h2 ref={heading} tabIndex={-1}>Choose a doctor</h2>
          <label className="label mt-4" htmlFor="sort">Sort by</label>
          <select id="sort" className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            {recommendedId && <option value="recommended">Recommended first</option>}
            <option value="cost">Lowest estimated fee</option>
            <option value="soonest">Soonest open time</option>
            <option value="distance">Closest</option>
          </select>
          <ul className="mt-5 grid gap-4">
            {sortOptions(options, sort, recommendedId).map(({ doctor, slots }) => (
              <li key={doctor.id} className="card">
                <DoctorFacts
                  doctor={doctor}
                  schedule={schedules[doctor.id]!}
                  recommendedBy={doctor.id === recommendedId ? props.recommendedBy : undefined}
                  profileHref={`/patient/doctors/${doctor.id}${referralId ? `?from=${referralId}` : ""}`}
                />
                <button
                  type="button"
                  className="btn mt-4 w-full"
                  disabled={!slots.length}
                  onClick={() => setDoctorId(doctor.id)}
                  aria-label={`See times for ${doctor.name}`}
                >
                  {slots.length ? `Next: ${when(slots[0]!.startsAt)}` : "No open times"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === 1 && chosen && (
        <section>
          <button type="button" className="btn btn-small" onClick={() => { setDoctorId(null); setSlotId(null); }}>Change doctor</button>
          <h2 ref={heading} tabIndex={-1} className="mt-5">Times with {chosen.doctor.name}</h2>
          <div aria-label={`Open times for ${chosen.doctor.name}`} role="group" className="mt-4 grid gap-4">
            {[...days].map(([label, list]) => (
              <div key={label}>
                <h3 className="text-small text-muted">{when(list[0]!.startsAt).split(",")[0]}, {label}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {list.map((s) => (
                    <li key={s.id}>
                      <button type="button" className="btn btn-small" onClick={() => setSlotId(s.id)} aria-label={when(s.startsAt)}>
                        {when(s.startsAt).split(", ").at(-1)}{s.isOnline && ", online"}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {step === 2 && chosen && slot && (
        <section>
          <button type="button" className="btn btn-small" onClick={() => setSlotId(null)}>Change time</button>
          <h2 ref={heading} tabIndex={-1} className="mt-5">Choose what {chosen.doctor.name} can see</h2>
          <p className="mt-2 text-muted">{visitTime(slot.startsAt, slot.isOnline)}. Estimated fee {peso(chosen.doctor.feePhp)}.</p>
          {!referralId && (
            <div className="mt-5">
              <label className="label" htmlFor="visit-reason">What is the visit for? (optional)</label>
              <textarea id="visit-reason" className="field" rows={2} maxLength={500} value={visitReason} onChange={(e) => setVisitReason(e.target.value)} />
            </div>
          )}
          <ShareChecklist
            values={referralId ? props.health : { ...props.health, reason: visitReason.trim() || "Nothing written yet." }}
            selected={fields}
            onChange={setFields}
          />
          <p className="mt-3 text-small text-muted">Your name and appointment time are always included.</p>
          <button
            type="button"
            className="btn btn-primary mt-5 w-full"
            disabled={pending}
            onClick={() => run(() => bookAppointment({ referralId, slotId: slot.id, fields, visitReason }))}
          >
            {pending ? "Booking" : fields.length ? `Book and share ${fields.length} of ${SHARE_FIELDS.length} details` : "Book and share no health details"}
          </button>
        </section>
      )}
    </div>
  );
}
