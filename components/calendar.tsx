"use client";

import { useState } from "react";

export type DayMark = { open: number; booked: number };

// Calendar days are plain dates, so all the arithmetic and labels here stay in UTC.
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(new Date(`${date}T00:00:00Z`));

export const dayTitle = (date: string) => format(date, { weekday: "long", month: "long", day: "numeric" });

function shift(month: string, by: number) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, number! - 1 + by, 1)).toISOString().slice(0, 7);
}

/** One month at a time. Days with something on them are tinted and counted. */
export function Calendar({ marks, selected, onSelect, min, max, pickEmpty }: {
  marks: Record<string, DayMark>;
  selected: string;
  onSelect: (date: string) => void;
  min: string;
  max: string;
  /** Lets a doctor choose an empty day in order to add a time to it. */
  pickEmpty?: boolean;
}) {
  const [view, setView] = useState<string | null>(null);
  const [seen, setSeen] = useState(selected);
  // A day chosen from outside (the date box) brings its month into view.
  if (seen !== selected) {
    setSeen(selected);
    setView(null);
  }
  const month = view ?? selected.slice(0, 7);
  const [year, number] = month.split("-").map(Number);
  const lead = new Date(Date.UTC(year!, number! - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(year!, number!, 0)).getUTCDate();
  const days = Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const arrow = "btn btn-small !min-h-10 !w-10 !px-0";

  return (
    <div className="card !p-3 sm:!p-5">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className={arrow} aria-label="Previous month" disabled={month <= min.slice(0, 7)} onClick={() => setView(shift(month, -1))}>
          &lsaquo;
        </button>
        <p className="font-extrabold" aria-live="polite">{format(`${month}-01`, { month: "long", year: "numeric" })}</p>
        <button type="button" className={arrow} aria-label="Next month" disabled={month >= max.slice(0, 7)} onClick={() => setView(shift(month, 1))}>
          &rsaquo;
        </button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <span key={d} className="pb-1 text-small text-muted">{d}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`blank-${i}`} />)}
        {days.map((date) => {
          const mark = marks[date] ?? { open: 0, booked: 0 };
          const usable = mark.open + mark.booked > 0 || (pickEmpty && date >= min && date <= max);
          const chosen = date === selected;
          const about = [mark.booked && `${mark.booked} booked`, mark.open && `${mark.open} open`].filter(Boolean).join(", ");
          return (
            <button
              key={date}
              type="button"
              data-date={date}
              disabled={!usable}
              aria-pressed={chosen}
              aria-label={`${dayTitle(date)}${about ? `, ${about}` : ""}`}
              onClick={() => {
                setView(null);
                onSelect(date);
              }}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl text-small font-extrabold leading-tight ${
                chosen
                  ? "bg-primary text-white"
                  : mark.open + mark.booked
                    ? "cursor-pointer bg-sky-tint text-navy hover:bg-sky"
                    : usable
                      ? "cursor-pointer text-navy hover:bg-sky-tint"
                      : "font-normal text-muted/50"
              }`}
            >
              {Number(date.slice(8))}
              <span aria-hidden className="mt-0.5 flex h-1.5 gap-0.5">
                {mark.booked > 0 && <span className="size-1.5 rounded-full bg-sun" />}
                {mark.open > 0 && <span className={`size-1.5 rounded-full ${chosen ? "bg-white" : "bg-primary"}`} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
