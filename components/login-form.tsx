"use client";

import { useState } from "react";
import { signIn } from "@/app/actions";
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
