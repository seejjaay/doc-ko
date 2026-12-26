"use client";

import { useState } from "react";
import { addWeekly } from "@/app/actions";
import { weeklyDates } from "@/lib/rules";
import { useAction } from "./actions-ui";

const DAYS = [
  [1, "Mon", "Monday"], [2, "Tue", "Tuesday"], [3, "Wed", "Wednesday"], [4, "Thu", "Thursday"],
  [5, "Fri", "Friday"], [6, "Sat", "Saturday"], [0, "Sun", "Sunday"],
] as const;
const WEEKS = [1, 2, 4, 8];

/** Set the same hours for many weeks at once instead of one day at a time. */
export function WeeklyHours({ today }: { today: string }) {
  const [days, setDays] = useState<number[]>([]);
  const [times, setTimes] = useState<string[]>([""]);
  const [weeks, setWeeks] = useState(4);
  const [online, setOnline] = useState(false);
  const [replace, setReplace] = useState(false);
  const { run, pending } = useAction();
  const filled = [...new Set(times.filter(Boolean))];
  const total = days.length ? weeklyDates(today, weeks, days).length * filled.length : 0;

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => addWeekly({ days, times: filled, online, weeks, replace }));
      }}
    >
      <fieldset>
        <legend className="label">Which days</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-small" onClick={() => setDays([1, 2, 3, 4, 5])}>Weekdays</button>
          {DAYS.map(([value, short, long]) => (
            <button
              key={value}
              type="button"
              className="btn btn-small"
              aria-label={long}
              aria-pressed={days.includes(value)}
              onClick={() => setDays(days.includes(value) ? days.filter((d) => d !== value) : [...days, value])}
            >
              {short}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Times each of those days (Philippine time)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {times.map((time, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="time"
                className="field"
                aria-label={`Time ${i + 1}`}
                value={time}
                onChange={(e) => setTimes(times.map((t, j) => (j === i ? e.target.value : t)))}
              />
              {times.length > 1 && (
                <button type="button" className="btn btn-small" aria-label={`Remove time ${i + 1}`} onClick={() => setTimes(times.filter((_, j) => j !== i))}>
                  &times;
                </button>
              )}
            </div>
          ))}
        </div>
        {times.length < 12 && (
          <button type="button" className="btn btn-small mt-2" onClick={() => setTimes([...times, ""])}>Add another time</button>
        )}
      </fieldset>

      <div>
        <label className="label" htmlFor="weeks">For how long</label>
        <select id="weeks" className="field" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
          {WEEKS.map((w) => <option key={w} value={w}>{w === 1 ? "The next week" : `The next ${w} weeks`}</option>)}
        </select>
      </div>

      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-primary" checked={online} onChange={(e) => setOnline(e.target.checked)} />
        These are online visits
      </label>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1 size-5 accent-primary" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
        <span>
          Replace my other open times in this period
          <span className="block text-small text-muted">Booked visits always stay.</span>
        </span>
      </label>

      <button className="btn btn-primary" disabled={pending || !total}>
        {pending ? "Saving" : total ? `Set ${total} ${total === 1 ? "time" : "times"}` : "Choose days and times"}
      </button>
    </form>
  );
}
