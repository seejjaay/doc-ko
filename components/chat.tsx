"use client";

import { useEffect, useState } from "react";
import { markThreadRead, sendMessage } from "@/app/actions";
import { useAction } from "./actions-ui";

/** Marks the conversation as read whenever a newer message is on screen. */
export function MarkRead({ thread, latest }: { thread: string; latest: string }) {
  useEffect(() => {
    if (latest) void markThreadRead(thread);
  }, [thread, latest]);
  return null;
}

export function Composer({ thread }: { thread: string }) {
  const [body, setBody] = useState("");
  const { run, pending } = useAction();
  return (
    <form
      className="mt-5 flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => sendMessage(thread, body), () => setBody(""));
      }}
    >
      <div className="flex-1">
        <label className="sr-only" htmlFor="message">Message</label>
        <textarea id="message" className="field" rows={2} maxLength={1000} placeholder="Write a message" value={body} onChange={(e) => setBody(e.target.value)} />
      </div>
      <button className="btn btn-primary" disabled={pending || !body.trim()}>{pending ? "Sending" : "Send"}</button>
    </form>
  );
}
