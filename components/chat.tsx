"use client";

import { useEffect, useState } from "react";
import { markThreadRead, sendMessage } from "@/app/actions";
import { useAction } from "./actions-ui";

/** Marks the conversation as read whenever a newer message is on screen. */
export function MarkRead({ thread, latest }: { thread: string; latest: string }) {
  useEffect(() => {
    if (!latest) return;
    void markThreadRead(thread);
    // Open on the newest message, and follow new ones as they arrive.
    document.querySelector('ol[aria-label="Messages"] > li:last-child')?.scrollIntoView({ block: "nearest" });
  }, [thread, latest]);
  return null;
}

export function Composer({ thread }: { thread: string }) {
  const [body, setBody] = useState("");
  const { run, pending } = useAction();
  return (
    <form
      className="flex items-end gap-2"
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
