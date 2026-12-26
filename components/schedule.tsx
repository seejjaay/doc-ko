"use client";

import Link from "next/link";
import { useState } from "react";
import { addSlot, removeSlot } from "@/app/actions";
import { clockTime, dateKey, when } from "@/lib/format";
import type { Status } from "@/lib/types";
import { useAction } from "./actions-ui";
import { Calendar, dayTitle, type DayMark } from "./calendar";
import { WeeklyHours } from "./weekly-hours";
import { Chip } from "./ui";

export type ScheduleEntry = {
  slotId: string;
  startsAt: string;
  isOnline: boolean;
  visit: { id: string; patient: string; status: Status } | null;
};

/** A doctor's month: which days have visits or open times, what's on each, and adding more. */
export function Schedule({ entries, today, last }: { entries: ScheduleEntry[]; today: string; last: string }) {
  const marks: Record<string, DayMark> = {};
  for (const e of entries) {
    const key = dateKey(e.startsAt);
    const mark = marks[key] ?? { open: 0, booked: 0 };
    marks[key] = e.visit ? { ...mark, booked: mark.booked + 1 } : { ...mark, open: mark.open + 1 };
  }
  const keys = Object.keys(marks).sort();
  // Open on the next day with something on it.
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? keys.find((k) => k >= today) ?? today;
  const [time, setTime] = useState("");
  const [online, setOnline] = useState(false);
  const adding = useAction();
  const removing = useAction();
  const list = entries.filter((e) => dateKey(e.startsAt) === date);
  const min = keys[0] && keys[0] < today ? keys[0] : today;

  return (
    <div className="page-wide @container">
    <details className="card mb-6">
      <summary className="cursor-pointer font-extrabold">Set my weekly hours</summary>
      <p className="mb-5 mt-1 text-small text-muted">The same days and times for several weeks, added in one go.</p>
      <WeeklyHours today={today} />
    </details>
    <div className="grid gap-6 @3xl:grid-cols-[26rem_minmax(0,1fr)] @3xl:items-start @3xl:gap-8">
      <div className="@3xl:row-span-2">
        <Calendar marks={marks} selected={date} onSelect={setPicked} min={min} max={last} pickEmpty />
        <p className="mt-3 flex flex-wrap gap-4 text-small text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-sun" />Booked</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" />Open</span>
        </p>
      </div>

      <section>
        <h2>{dayTitle(date)}</h2>
        {list.length ? (
          <ul className="card rows mt-3">
            {list.map((e) => (
              <li key={e.slotId} className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
                <span className="font-bold">
                  {clockTime(e.startsAt)}
                  {e.isOnline && <span className="block text-small font-normal text-muted">Online</span>}
                </span>
                {e.visit ? (
                  <span className="flex flex-wrap items-center justify-end gap-2">
                    <Link href={`/doctor/visits/${e.visit.id}`} className="font-bold text-primary underline">{e.visit.patient}</Link>
                    <Chip status={e.visit.status} />
                  </span>
                ) : (
                  <span className="flex items-center gap-3">
                    <span className="text-small text-muted">Open</span>
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      disabled={removing.pending}
                      aria-label={`Remove ${when(e.startsAt)}`}
                      onClick={() => removing.run(() => removeSlot(e.slotId))}
                    >
                      Remove
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="card mt-3 text-muted">Nothing on this day.</p>
        )}
      </section>

      <form
        className="card grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          adding.run(() => addSlot(date, time, online), () => setTime(""));
        }}
      >
        <h2 className="sm:col-span-2">Add an open time</h2>
        <div>
          <label className="label" htmlFor="slot-date">Date</label>
          <input id="slot-date" type="date" min={today} max={last} className="field" value={date} onChange={(e) => e.target.value && setPicked(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="slot-time">Time (Philippine time)</label>
          <input id="slot-time" type="time" className="field" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-primary" checked={online} onChange={(e) => setOnline(e.target.checked)} />
          Online visit
        </label>
        <button className="btn btn-primary" disabled={adding.pending || !time || date < today}>
          {adding.pending ? "Adding" : "Add time"}
        </button>
      </form>
    </div>
    </div>
  );
}
