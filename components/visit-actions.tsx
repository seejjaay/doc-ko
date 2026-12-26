"use client";

import { useRef, useState } from "react";
import { cancelVisit, confirmVisit, declineVisit, markSeen, rescheduleVisit, sendNote, type Result } from "@/app/actions";
import { when } from "@/lib/format";
import type { Slot } from "@/lib/types";
import { useAction } from "./actions-ui";

function ReasonDialog({ trigger, title, body, label, required, confirm, action }: {
  trigger: string;
  title: string;
  body: string;
  label: string;
  required: boolean;
  confirm: string;
  action: (reason: string) => Promise<Result>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const { run, pending } = useAction();
  return (
    <>
      <button type="button" className="btn btn-danger flex-1" onClick={() => dialog.current?.showModal()}>{trigger}</button>
      <dialog ref={dialog} className="dialog" aria-label={title}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => action(reason), () => dialog.current?.close());
          }}
        >
          <h2>{title}</h2>
          <p className="mt-2">{body}</p>
          <label className="label mt-4" htmlFor="reason">{label}</label>
          <textarea id="reason" className="field" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn" onClick={() => dialog.current?.close()}>Keep the visit</button>
            <button className="btn btn-primary" disabled={pending || (required && !reason.trim())}>
              {pending ? "Saving" : confirm}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function CancelVisit({ appointmentId, doctor, byPatient }: { appointmentId: string; doctor?: string; byPatient?: boolean }) {
  return (
    <ReasonDialog
      trigger="Cancel visit"
      title="Cancel this visit?"
      body={byPatient ? `The time opens up again and ${doctor} can no longer see what you shared.` : "The patient and the referring doctor are told why."}
      label={byPatient ? "Reason (optional)" : "Reason for the patient"}
      required={!byPatient}
      confirm="Cancel visit"
      action={(reason) => cancelVisit(appointmentId, reason)}
    />
  );
}

export function ConfirmOrDecline({ appointmentId }: { appointmentId: string }) {
  const { run, pending } = useAction();
  return (
    <div className="flex flex-wrap gap-3">
      <button type="button" className="btn btn-primary flex-1" disabled={pending} onClick={() => run(() => confirmVisit(appointmentId))}>
        {pending ? "Saving" : "Confirm visit"}
      </button>
      <ReasonDialog
        trigger="Decline"
        title="Decline this booking?"
        body="The patient is told why, and can choose another time or doctor. You lose access to what they shared."
        label="Reason for the patient"
        required
        confirm="Decline booking"
        action={(reason) => declineVisit(appointmentId, reason)}
      />
    </div>
  );
}

export function SeenButton({ appointmentId }: { appointmentId: string }) {
  const { run, pending } = useAction();
  return (
    <button type="button" className="btn btn-primary flex-1" disabled={pending} onClick={() => run(() => markSeen(appointmentId))}>
      {pending ? "Saving" : "Mark as seen"}
    </button>
  );
}

export function NoteForm({ appointmentId, referrer }: { appointmentId: string; referrer: string }) {
  const [note, setNote] = useState("");
  const { run, pending } = useAction();
  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => sendNote(appointmentId, note));
      }}
    >
      <label className="label" htmlFor="note">Note back to {referrer}</label>
      <textarea id="note" className="field" rows={4} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn btn-primary mt-4 w-full" disabled={pending || !note.trim()}>
        {pending ? "Sending" : "Send note"}
      </button>
    </form>
  );
}

export function MoveVisit({ appointmentId, slots }: { appointmentId: string; slots: Slot[] }) {
  const [chosen, setChosen] = useState<Slot | null>(null);
  const { run, pending } = useAction();
  const still = slots.find((s) => s.id === chosen?.id);
  return (
    <>
      <ul className="flex flex-wrap gap-2" aria-label="Other open times">
        {slots.map((s) => (
          <li key={s.id}>
            <button type="button" className="btn btn-small" aria-pressed={still?.id === s.id} onClick={() => setChosen(s)}>
              {when(s.startsAt)}{s.isOnline && ", online"}
            </button>
          </li>
        ))}
      </ul>
      {!slots.length && <p>No other open times right now.</p>}
      <button
        type="button"
        className="btn btn-primary mt-6 w-full"
        disabled={!still || pending}
        onClick={() => still && run(() => rescheduleVisit(appointmentId, still.id))}
      >
        {pending ? "Saving" : still ? `Move to ${when(still.startsAt)}` : "Choose a new time"}
      </button>
    </>
  );
}
