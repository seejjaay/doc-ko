"use client";

import { SHARE_FIELDS } from "@/lib/rules";
import type { ShareField } from "@/lib/types";

export function ShareChecklist({ values, selected, onChange }: {
  values: Record<ShareField, string>;
  selected: ShareField[];
  onChange: (fields: ShareField[]) => void;
}) {
  const all = selected.length === SHARE_FIELDS.length;
  return (
    <fieldset className="mt-5">
      <legend className="label">Tick what to share</legend>
      <button type="button" className="btn btn-small" onClick={() => onChange(all ? [] : SHARE_FIELDS.map((f) => f.id))}>
        {all ? "Clear all" : "Select all"}
      </button>
      <ul className="mt-3 grid gap-2">
        {SHARE_FIELDS.map((field) => {
          const on = selected.includes(field.id);
          return (
            <li key={field.id}>
              <label className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${on ? "border-primary bg-sky-tint" : "border-line bg-white"}`}>
                <input
                  type="checkbox"
                  className="mt-1 size-5 accent-primary"
                  checked={on}
                  onChange={(e) => onChange(e.target.checked ? [...selected, field.id] : selected.filter((id) => id !== field.id))}
                />
                <span>
                  <span className="block font-bold">{field.label}</span>
                  <span className="block text-small text-muted">{values[field.id]}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
