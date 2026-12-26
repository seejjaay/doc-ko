"use client";

import { useState } from "react";
import { addSlot, removeSlot } from "@/app/actions";
import { useAction } from "./actions-ui";

export function AddTime({ today }: { today: string }) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [online, setOnline] = useState(false);
  const { run, pending } = useAction();
  return (
    <form
      className="card grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => addSlot(date, time, online), () => setTime(""));
      }}
    >
      <div>
        <label className="label" htmlFor="slot-date">Date</label>
        <input id="slot-date" type="date" min={today} className="field" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="slot-time">Time (Philippine time)</label>
        <input id="slot-time" type="time" className="field" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-primary" checked={online} onChange={(e) => setOnline(e.target.checked)} />
        Online visit
      </label>
      <button className="btn btn-primary" disabled={pending || !date || !time}>{pending ? "Adding" : "Add time"}</button>
    </form>
  );
}

export function RemoveTime({ slotId, label }: { slotId: string; label: string }) {
  const { run, pending } = useAction();
  return (
    <button type="button" className="btn btn-small btn-danger" disabled={pending} aria-label={`Remove ${label}`} onClick={() => run(() => removeSlot(slotId))}>
      Remove
    </button>
  );
}
