"use client";

import { useState } from "react";
import { askQuestion, setBlocker } from "@/app/actions";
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

export function QuestionForm({ referralId, referrer, asked }: { referralId: string; referrer: string; asked: boolean }) {
  const [question, setQuestion] = useState("");
  const { run, pending } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => askQuestion(referralId, question), () => setQuestion(""));
      }}
    >
      <label className="label" htmlFor="question">{asked ? "Ask another question (replaces the last one)" : `Your question for ${referrer}`}</label>
      <textarea
        id="question"
        className="field"
        rows={3}
        maxLength={500}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
      />
      <button className="btn btn-primary mt-3" disabled={pending || !question.trim()}>
        {pending ? "Sending" : "Send question"}
      </button>
    </form>
  );
}
