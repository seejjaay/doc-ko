"use client";

import { SHARE_FIELDS } from "@/lib/rules";
import type { ShareField } from "@/lib/types";

export function ShareChecklist({
  values,
  selected,
  onChange,
}: {
  values: Record<ShareField, string>;
  selected: ShareField[];
  onChange: (fields: ShareField[]) => void;
}) {
  const all = selected.length === SHARE_FIELDS.length;
  return (
    <fieldset className="mt-4">
      <legend className="label">Tick what to share</legend>
      <button type="button" className="btn btn-small" onClick={() => onChange(all ? [] : SHARE_FIELDS.map((f) => f.id))}>
        {all ? "Clear all" : "Select all"}
      </button>
      <div className="stack copy-patient mt-3">
        <div className="slip lines">
          {SHARE_FIELDS.map((field) => (
            <div key={field.id}>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 size-5 accent-ink"
                  checked={selected.includes(field.id)}
                  onChange={(e) =>
                    onChange(e.target.checked ? [...selected, field.id] : selected.filter((id) => id !== field.id))
                  }
                />
                <span>
                  <span className="block font-bold">{field.label}</span>
                  <span className="block text-small">{values[field.id]}</span>
                </span>
              </label>
            </div>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
