"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { markSeen, sendNote } from "@/app/actions";
import type { Doctor } from "@/lib/types";
import { useAction } from "./actions-ui";

export function DoctorSwitch({ doctors, current }: { doctors: Doctor[]; current: string }) {
  const router = useRouter();
  return (
    <div className="mt-3">
      <label className="label" htmlFor="as">Signed in as</label>
      <select id="as" className="field" value={current} onChange={(e) => router.push(`/specialist?as=${e.target.value}`)}>
        {doctors.map((d) => (
          <option key={d.id} value={d.id}>{d.name}, {d.specialty}</option>
        ))}
      </select>
    </div>
  );
}

export function SeenButton({ appointmentId }: { appointmentId: string }) {
  const { run, pending } = useAction();
  return (
    <button type="button" className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => markSeen(appointmentId))}>
      {pending ? "Saving" : "Mark as seen"}
    </button>
  );
}

export function NoteForm({ appointmentId, referrer }: { appointmentId: string; referrer: string }) {
  const [note, setNote] = useState("");
  const { run, pending } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => sendNote(appointmentId, note));
      }}
    >
      <label className="label" htmlFor="note">Note back to {referrer}</label>
      <textarea id="note" className="field" rows={4} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn btn-primary mt-3 w-full" disabled={pending || !note.trim()}>
        {pending ? "Sending" : "Send note"}
      </button>
    </form>
  );
}
