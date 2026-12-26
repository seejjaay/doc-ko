"use client";

import { useState } from "react";
import { peso } from "@/lib/format";
import { NO_FILTER, type DoctorFilter } from "@/lib/rules";
import type { Option } from "@/lib/types";
import { Glyph } from "./art";

const MODES = { online: "Online visits", clinic: "In person" } as const;

/** One search box for name, specialty, hospital or concern, with filters behind a button. */
export function DoctorFilters({ options, value, onChange, count, fixedSpecialty, startOpen }: {
  options: Option[];
  value: DoctorFilter;
  onChange: (filter: DoctorFilter) => void;
  count: number;
  /** A referral already decides the specialty. */
  fixedSpecialty?: boolean;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(startOpen));
  const unique = (list: string[]) => [...new Set(list)].sort();
  // Family medicine first: it is where most visits start.
  const specialties = unique(options.map((o) => o.doctor.specialty)).sort(
    (a, b) => Number(b === "Family medicine") - Number(a === "Family medicine"),
  );
  const hospitals = unique(options.map((o) => o.doctor.hospital));
  const fees = unique(options.map((o) => String(o.doctor.feePhp))).map(Number).sort((a, b) => a - b);
  const set = (patch: Partial<DoctorFilter>) => onChange({ ...value, ...patch });

  const tags: { label: string; clear: Partial<DoctorFilter> }[] = [];
  if (value.hospital) tags.push({ label: value.hospital, clear: { hospital: "" } });
  if (!fixedSpecialty && value.specialty) tags.push({ label: value.specialty, clear: { specialty: "" } });
  if (value.mode) tags.push({ label: MODES[value.mode], clear: { mode: "" } });
  if (value.maxFee !== null) tags.push({ label: `Up to ${peso(value.maxFee)}`, clear: { maxFee: null } });

  return (
    <div>
      <div className="flex gap-2">
        <label className="sr-only" htmlFor="doctor-search">Search doctors, specialties, hospitals or concerns</label>
        <span className="relative flex-1">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"><Glyph name="search" /></span>
          <input
            id="doctor-search"
            type="search"
            maxLength={60}
            className="field !rounded-full !pl-12"
            placeholder="Doctor, specialty, hospital"
            value={value.query}
            onChange={(e) => set({ query: e.target.value })}
          />
        </span>
        <button type="button" className="btn !rounded-full" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Glyph name="filter" /> Filters{tags.length > 0 && ` (${tags.length})`}
        </button>
      </div>

      {!fixedSpecialty && (
        <div role="group" aria-label="Specialty" className="mt-3 flex flex-wrap gap-2">
          {specialties.map((s) => (
            <button key={s} type="button" className="btn btn-small" aria-pressed={value.specialty === s}
              onClick={() => set({ specialty: value.specialty === s ? "" : s })}>
              {s}
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="card mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="filter-hospital">Hospital or location</label>
            <select id="filter-hospital" className="field" value={value.hospital} onChange={(e) => set({ hospital: e.target.value })}>
              <option value="">Anywhere</option>
              {hospitals.map((h) => {
                const area = options.find((o) => o.doctor.hospital === h)!.doctor.area;
                return <option key={h} value={h}>{h}, {area}</option>;
              })}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="filter-mode">Visit type</label>
            <select id="filter-mode" className="field" value={value.mode} onChange={(e) => set({ mode: e.target.value as DoctorFilter["mode"] })}>
              <option value="">Any</option>
              <option value="online">{MODES.online}</option>
              <option value="clinic">{MODES.clinic}</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="filter-fee">Highest estimated fee</label>
            <select id="filter-fee" className="field" value={value.maxFee ?? ""} onChange={(e) => set({ maxFee: e.target.value ? Number(e.target.value) : null })}>
              <option value="">Any</option>
              {fees.map((f) => <option key={f} value={f}>Up to {peso(f)}</option>)}
            </select>
          </div>
        </div>
      )}

      <p className="mt-3 text-small text-muted" role="status">{count === 1 ? "1 doctor" : `${count} doctors`}</p>
      {tags.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Active filters">
          {tags.map((t) => (
            <li key={t.label}>
              <button type="button" className="chip cursor-pointer" aria-label={`Remove filter ${t.label}`} onClick={() => set(t.clear)}>
                {t.label} &times;
              </button>
            </li>
          ))}
        </ul>
      )}
      {count === 0 && (
        <button type="button" className="btn btn-small mt-3" onClick={() => onChange({ ...NO_FILTER, specialty: fixedSpecialty ? value.specialty : "" })}>
          Clear filters
        </button>
      )}
    </div>
  );
}
