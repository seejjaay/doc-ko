"use client";

import { useState } from "react";
import { clockTime, dateKey } from "@/lib/format";
import type { Slot } from "@/lib/types";
import { Calendar, dayTitle, type DayMark } from "./calendar";

/** Pick a day on the calendar, then a time on that day. The first open day starts selected. */
export function TimePicker({ slots, chosenId, onPick, label }: {
  slots: Slot[];
  chosenId?: string;
  onPick: (slot: Slot) => void;
  label: string;
}) {
  const [date, setDate] = useState<string | null>(null);
  if (!slots.length) return <p className="card">No open times right now.</p>;

  const marks: Record<string, DayMark> = {};
  for (const s of slots) {
    const key = dateKey(s.startsAt);
    marks[key] = { open: (marks[key]?.open ?? 0) + 1, booked: 0 };
  }
  const keys = Object.keys(marks).sort();
  const chosen = slots.find((s) => s.id === chosenId);
  const active = date && marks[date] ? date : chosen ? dateKey(chosen.startsAt) : keys[0]!;

  return (
    <div className="@container">
    <div className="grid gap-5 @3xl:grid-cols-[24rem_minmax(0,1fr)] @3xl:items-start @3xl:gap-8">
      <Calendar marks={marks} selected={active} onSelect={setDate} min={keys[0]!} max={keys.at(-1)!} />
      <div>
        <h3>{dayTitle(active)}</h3>
        <ul className="mt-3 grid grid-cols-3 gap-2" aria-label={label}>
          {slots.filter((s) => dateKey(s.startsAt) === active).map((s) => (
            <li key={s.id}>
              <button type="button" className="btn btn-small w-full !flex-col !gap-0" aria-pressed={chosenId === s.id} onClick={() => onPick(s)}>
                {clockTime(s.startsAt)}
                {s.isOnline && <span className="font-normal">Online</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
    </div>
  );
}
