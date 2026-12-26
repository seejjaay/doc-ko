"use client";

import { useState } from "react";
import { completeSignup, requestSignup } from "@/app/actions";
import { useAction } from "./actions-ui";

export function SignupForm({ next }: { next: string }) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const { run, pending } = useAction();
  const ready = name.trim().length > 1 && Number(age) > 0 && phone.replace(/\D/g, "").length === 11;
  const details = { name, age: Number(age), phone };
  // Changing a detail means the code has to be asked for again.
  const change = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value);
    setSent(null);
    setCode("");
  };

  return (
    <form
      className="card grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (sent) run(() => completeSignup({ ...details, code, next }));
        else run(() => requestSignup(details), (r) => setSent(r.code ?? null));
      }}
    >
      <div>
        <label className="label" htmlFor="name">Full name</label>
        <input id="name" className="field" maxLength={60} autoComplete="off" value={name} onChange={change(setName)} />
      </div>
      <div>
        <label className="label" htmlFor="age">Age</label>
        <input id="age" type="number" min={1} max={120} className="field" value={age} onChange={change(setAge)} />
      </div>
      <div>
        <label className="label" htmlFor="phone">Mobile number</label>
        <input id="phone" type="tel" inputMode="numeric" autoComplete="off" className="field" placeholder="0900 123 4567" value={phone} onChange={change(setPhone)} />
      </div>
      {sent && (
        <>
          <p className="rounded-2xl bg-butter-tint p-4 text-small" role="status">
            Demo code: <strong>{sent}</strong>. In the real app this arrives by text.
          </p>
          <div>
            <label className="label" htmlFor="otp">6-digit code</label>
            <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="field" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
        </>
      )}
      <button className="btn btn-primary" disabled={pending || !ready || (sent !== null && code.length !== 6)}>
        {pending ? "One moment" : sent ? "Create account and continue" : "Send code"}
      </button>
    </form>
  );
}
