"use client";

import { useState } from "react";
import { requestCode, signIn, signInWithCode } from "@/app/actions";
import { useAction } from "./actions-ui";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const { run, pending } = useAction();
  return (
    <form
      className="mt-4 grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => signIn(email, password));
      }}
    >
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="username" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" type={show ? "text" : "password"} autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-small">
          <input type="checkbox" className="size-4 accent-primary" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show password
        </label>
      </div>
      <button className="btn btn-primary" disabled={pending || !email.trim() || !password}>
        {pending ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}

/** Patients: a mobile number, then the code. No password and no sign-up. */
export function MobileForm() {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const { run, pending } = useAction();
  return (
    <form
      className="mt-4 grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (sent) run(() => signInWithCode(phone, code));
        else run(() => requestCode(phone), (r) => setSent(r.code ?? null));
      }}
    >
      <div>
        <label className="label" htmlFor="phone">Mobile number</label>
        <input
          id="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="off"
          className="field"
          placeholder="0900 000 0001"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setSent(null);
            setCode("");
          }}
        />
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
      <button className="btn btn-primary" disabled={pending || phone.replace(/\D/g, "").length < 10 || (sent !== null && code.length !== 6)}>
        {pending ? "One moment" : sent ? "Sign in" : "Send code"}
      </button>
    </form>
  );
}
