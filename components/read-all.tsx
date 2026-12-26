"use client";

import { markAllRead } from "@/app/actions";
import { useAction } from "./actions-ui";

export function ReadAll() {
  const { run, pending } = useAction();
  return (
    <button type="button" className="btn btn-small mb-4" disabled={pending} onClick={() => run(markAllRead)}>
      Mark all as read
    </button>
  );
}
