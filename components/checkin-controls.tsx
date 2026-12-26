"use client";

import { setBlocker } from "@/app/actions";
import { BLOCKERS } from "@/lib/rules";
import type { BlockerReason } from "@/lib/types";
import { useAction } from "./actions-ui";

export function ReasonButtons({ referralId, selected }: { referralId: string; selected: BlockerReason | null }) {
  const { run, pending } = useAction();
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      {BLOCKERS.map((b) => (
        <button
          key={b.id}
          type="button"
          className="btn"
          aria-pressed={selected === b.id}
          disabled={pending}
          onClick={() => run(() => setBlocker(referralId, b.id))}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}
