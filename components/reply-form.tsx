"use client";

import { useState } from "react";
import { replyToLink } from "@/app/actions";
import { useAction } from "./actions-ui";

export function ReplyForm({ token, referrer }: { token: string; referrer: string }) {
  const [name, setName] = useState("");
  const [reply, setReply] = useState("");
  const { run, pending } = useAction();
  return (
    <form
      className="mt-4 grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => replyToLink(token, name, reply));
      }}
    >
      <div>
        <label className="label" htmlFor="reply-name">Your name</label>
        <input id="reply-name" className="field" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="reply">Reply to {referrer}</label>
        <textarea id="reply" className="field" rows={4} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} />
      </div>
      <button className="btn btn-primary" disabled={pending || !name.trim() || !reply.trim()}>
        {pending ? "Sending" : "Send reply"}
      </button>
    </form>
  );
}
