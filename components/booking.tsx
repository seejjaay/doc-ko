"use client";

import { useEffect, useRef, useState } from "react";
import { bookAppointment } from "@/app/actions";
import { peso, when } from "@/lib/format";
import { filterDoctors, NO_FILTER, sortOptions, type DoctorFilter } from "@/lib/rules";
import type { Option, SortKey } from "@/lib/types";
import { useAction } from "./actions-ui";
import { DoctorFilters } from "./doctor-filters";
import { TimePicker } from "./time-picker";
import { DoctorFacts, visitTime } from "./ui";

const STEPS = ["Doctor", "Time", "Review"];

/** Three short steps: who, when, then a look at what will be sent. */
export function BookingPicker(props: {
  referralId: string | null;
  options: Option[];
  schedules: Record<string, string>;
  focus: Record<string, string>;
  recommendedId: string | null;
  /** The referring doctor and their reason, for a referral. */
  recommendedBy?: string;
  reason?: string;
  initialSlotId: string | null;
  initialDoctorId?: string;
  initialFilter?: Partial<DoctorFilter>;
  filtersOpen?: boolean;
}) {
  const { referralId, options, recommendedId, schedules } = props;
  const initial = options.find((o) => o.slots.some((s) => s.id === props.initialSlotId));
  const asked = options.find((o) => o.doctor.id === props.initialDoctorId && o.slots.length);
  const [doctorId, setDoctorId] = useState((initial ?? asked)?.doctor.id ?? null);
  const [slotId, setSlotId] = useState(initial ? props.initialSlotId : null);
  const [sort, setSort] = useState<SortKey>(recommendedId ? "recommended" : "cost");
  const [filter, setFilter] = useState<DoctorFilter>({ ...NO_FILTER, ...props.initialFilter });
  const [note, setNote] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const { run, pending } = useAction();

  const chosen = options.find((o) => o.doctor.id === doctorId);
  const slot = chosen?.slots.find((s) => s.id === slotId);
  const step = slot ? 2 : chosen ? 1 : 0;
  const shown = filterDoctors(options, filter, props.focus);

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

  return (
    <div className="page-wide @container mt-6">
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
          <h2 ref={heading} tabIndex={-1} className="mb-4">Choose a doctor</h2>
          <DoctorFilters
            options={options}
            value={filter}
            onChange={setFilter}
            count={shown.length}
            fixedSpecialty={Boolean(referralId)}
            startOpen={props.filtersOpen}
          />
          <label className="label mt-4" htmlFor="sort">Sort by</label>
          <select id="sort" className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            {recommendedId && <option value="recommended">Recommended first</option>}
            <option value="cost">Lowest estimated fee</option>
            <option value="soonest">Soonest open time</option>
            <option value="distance">Closest</option>
          </select>
          <ul className="mt-5 grid gap-4 @3xl:grid-cols-2">
            {sortOptions(shown, sort, recommendedId).map(({ doctor, slots }) => (
              <li key={doctor.id} className="card flex flex-col justify-between">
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
          <div className="mt-4">
            <TimePicker
              key={chosen.doctor.id}
              slots={chosen.slots}
              chosenId={slotId ?? undefined}
              onPick={(s) => setSlotId(s.id)}
              label={`Open times for ${chosen.doctor.name}`}
            />
          </div>
        </section>
      )}

      {step === 2 && chosen && slot && (
        <section>
          <button type="button" className="btn btn-small" onClick={() => setSlotId(null)}>Change time</button>
          <div className="@3xl:grid @3xl:grid-cols-2 @3xl:items-start @3xl:gap-10">
          <div>
          <h2 ref={heading} tabIndex={-1} className="mt-5">Review your visit</h2>
          <dl className="card rows mt-4">
            <div><dt>Doctor</dt><dd className="font-bold">{chosen.doctor.name}</dd></div>
            <div><dt>When</dt><dd>{visitTime(slot.startsAt, slot.isOnline)}</dd></div>
            <div><dt>Where</dt><dd>{slot.isOnline ? "Online. The doctor sends you the meeting link." : `${chosen.doctor.hospital}, ${chosen.doctor.area}`}</dd></div>
            <div>
              <dt>{slot.isOnline ? "Fee, paid now" : "Estimated fee, paid at the clinic"}</dt>
              <dd className="font-bold">{peso(chosen.doctor.feePhp)}</dd>
            </div>
          </dl>

          </div>
          <div>
          <h3 className="mt-6">What {chosen.doctor.name} will see</h3>
          {props.reason && (
            <dl className="card rows mt-3">
              <div><dt>Reason for the visit, from {props.recommendedBy}</dt><dd>{props.reason}</dd></div>
            </dl>
          )}
          <div className="mt-4">
            <label className="label" htmlFor="visit-note">Your note (optional)</label>
            <textarea
              id="visit-note"
              className="field"
              rows={3}
              maxLength={500}
              placeholder="Anything else? For example, medicines or allergies."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <p className="mt-3 text-small text-muted">Your name and appointment time are always included.</p>
          {slot.isOnline && (
            <p className="mt-4 rounded-2xl bg-butter-tint p-4 text-small">
              Demo payment. No money moves, and no card or e-wallet details are asked for.
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary mt-5 w-full"
            disabled={pending}
            onClick={() => run(() => bookAppointment({ referralId, slotId: slot.id, note }))}
          >
            {pending ? "Booking" : slot.isOnline ? `Pay ${peso(chosen.doctor.feePhp)} and book` : "Confirm booking"}
          </button>
          </div>
          </div>
        </section>
      )}
    </div>
  );
}
