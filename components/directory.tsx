"use client";

import Link from "next/link";
import { useState } from "react";
import { when } from "@/lib/format";
import { bookingPath, filterDoctors, NO_FILTER, sortOptions, type DoctorFilter } from "@/lib/rules";
import type { Option, SortKey } from "@/lib/types";
import { DoctorFilters } from "./doctor-filters";
import { DoctorFacts } from "./ui";

/** The doctor list anyone can browse. Booking is the first thing that asks who you are. */
export function Directory({ options, schedules, focus }: {
  options: Option[];
  schedules: Record<string, string>;
  focus: Record<string, string>;
}) {
  const [filter, setFilter] = useState<DoctorFilter>(NO_FILTER);
  const [sort, setSort] = useState<SortKey>("cost");
  const shown = filterDoctors(options, filter, focus);

  return (
    <div className="@container">
      <DoctorFilters options={options} value={filter} onChange={setFilter} count={shown.length} />
      <label className="label mt-4" htmlFor="sort">Sort by</label>
      <select id="sort" className="field" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
        <option value="cost">Lowest estimated fee</option>
        <option value="soonest">Soonest open time</option>
        <option value="distance">Closest</option>
      </select>
      <ul className="mt-5 grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        {sortOptions(shown, sort, null).map(({ doctor, slots }) => (
          <li key={doctor.id} className="card flex flex-col justify-between">
            <DoctorFacts doctor={doctor} schedule={schedules[doctor.id]!} profileHref={`/doctors/${doctor.id}`} />
            <p className="mt-3 text-small">{slots[0] ? `Next open: ${when(slots[0].startsAt)}` : "No open times right now"}</p>
            <Link
              href={`/signup?next=${encodeURIComponent(bookingPath(doctor.specialty, doctor.id))}`}
              className="btn btn-primary mt-3 w-full"
              aria-label={`Book ${doctor.name}`}
            >
              Book
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
