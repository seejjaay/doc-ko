"use client";

import { useState } from "react";
import { answerQuestion, createReferral, saveProfile } from "@/app/actions";
import { peso } from "@/lib/format";
import { URGENCY_LABEL } from "@/lib/rules";
import type { Doctor, Profile, Urgency } from "@/lib/types";
import { useAction } from "./actions-ui";

export function ReferralForm({ patients, specialists, initialPatientId }: {
  patients: { id: string; name: string }[];
  specialists: Doctor[];
  initialPatientId: string;
}) {
  const [patientId, setPatientId] = useState(initialPatientId);
  const [specialty, setSpecialty] = useState("");
  const [reason, setReason] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("routine");
  const [recommendedDoctorId, setRecommended] = useState("");
  const [onlineAllowed, setOnline] = useState(false);
  const { run, pending } = useAction();

  const specialties = [...new Set(specialists.map((d) => d.specialty))].sort();
  const ready = patientId && specialty && reason.trim();

  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => createReferral({ patientId, specialty, reason, urgency, recommendedDoctorId, onlineAllowed }));
      }}
    >
      <div className="grid gap-5">
        <div>
          <label className="label" htmlFor="patient">Patient</label>
          <select id="patient" className="field" required value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Choose a patient</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="specialty">Specialty</label>
          <select
            id="specialty"
            className="field"
            required
            value={specialty}
            onChange={(e) => {
              setSpecialty(e.target.value);
              setRecommended("");
            }}
          >
            <option value="">Choose a specialty</option>
            {specialties.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="reason">Reason for referral</label>
          <textarea id="reason" className="field" rows={3} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <fieldset>
          <legend className="label">Urgency</legend>
          <div className="flex flex-wrap gap-4">
            {(Object.keys(URGENCY_LABEL) as Urgency[]).map((u) => (
              <label key={u} className="flex cursor-pointer items-center gap-2">
                <input type="radio" name="urgency" className="size-5 accent-primary" checked={urgency === u} onChange={() => setUrgency(u)} />
                {URGENCY_LABEL[u]}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="recommended">Recommend a doctor (optional)</label>
          <select id="recommended" className="field" disabled={!specialty} value={recommendedDoctorId} onChange={(e) => setRecommended(e.target.value)}>
            <option value="">No recommendation</option>
            {specialists.filter((d) => d.specialty === specialty).map((d) => (
              <option key={d.id} value={d.id}>{d.name}, {peso(d.feePhp)}</option>
            ))}
          </select>
        </div>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-primary" checked={onlineAllowed} onChange={(e) => setOnline(e.target.checked)} />
          An online visit is fine for this referral
        </label>
        <button className="btn btn-primary" disabled={pending || !ready}>
          {pending ? "Sending" : "Send referral"}
        </button>
      </div>
    </form>
  );
}

export function AnswerForm({ referralId }: { referralId: string }) {
  const [answer, setAnswer] = useState("");
  const { run, pending } = useAction();
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => answerQuestion(referralId, answer));
      }}
    >
      <label className="label" htmlFor="answer">Your answer</label>
      <textarea id="answer" className="field" rows={3} maxLength={500} value={answer} onChange={(e) => setAnswer(e.target.value)} />
      <button className="btn btn-primary mt-3" disabled={pending || !answer.trim()}>
        {pending ? "Sending" : "Send answer"}
      </button>
    </form>
  );
}

export function ProfileForm({ saved }: { saved: Profile }) {
  const [form, setForm] = useState(saved);
  const { run, pending } = useAction();
  const changed = JSON.stringify(form) !== JSON.stringify(saved);
  const set = (patch: Partial<Profile>) => setForm({ ...form, ...patch });
  const { about, focus, languages, years, feePhp, isPublic } = form;

  return (
    <form
      className="card grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveProfile({ about, focus, languages, years, feePhp, isPublic }));
      }}
    >
      <div>
        <label className="label" htmlFor="about">About you</label>
        <textarea id="about" className="field" rows={4} maxLength={600} value={about} onChange={(e) => set({ about: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="focus">What you see patients for (separate with commas)</label>
        <input id="focus" className="field" maxLength={300} value={focus} onChange={(e) => set({ focus: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="languages">Languages</label>
        <input id="languages" className="field" maxLength={120} value={languages} onChange={(e) => set({ languages: e.target.value })} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="years">Years in practice</label>
          <input id="years" type="number" min={0} max={70} className="field" value={years} onChange={(e) => set({ years: Number(e.target.value) })} />
        </div>
        <div>
          <label className="label" htmlFor="fee">Estimated fee in pesos</label>
          <input id="fee" type="number" min={0} max={100000} step={50} className="field" value={feePhp} onChange={(e) => set({ feePhp: Number(e.target.value) })} />
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-primary" checked={isPublic} onChange={(e) => set({ isPublic: e.target.checked })} />
        Show my profile to patients
      </label>
      <button className="btn btn-primary" disabled={pending || !changed}>{pending ? "Saving" : "Save profile"}</button>
    </form>
  );
}
