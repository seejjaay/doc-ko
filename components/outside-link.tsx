"use client";

import { useState } from "react";
import { createShareLink, revokeShareLink } from "@/app/actions";
import { when } from "@/lib/format";
import { SHARE_FIELDS } from "@/lib/rules";
import type { ShareField } from "@/lib/types";
import { useAction, useToast } from "./actions-ui";
import { ShareChecklist } from "./share-checklist";

export function OutsideLink({
  referralId,
  health,
  active,
}: {
  referralId: string;
  health: Record<ShareField, string>;
  active: { id: string; expiresAt: string; approvedFields: ShareField[] } | null;
}) {
  const [expanded, setExpanded] = useState(Boolean(active));
  const [fields, setFields] = useState<ShareField[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const { run, pending } = useAction();
  const toast = useToast();
  // The address exists only in this browser tab: the database keeps a fingerprint of it.
  const url = token && active ? `${window.location.origin}/s/${token}` : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url!);
      toast("Link copied", true);
    } catch {
      toast("Couldn't copy. Select the address and copy it yourself.", false);
    }
  };

  return (
    <details className="sheet mt-6" open={expanded} onToggle={(e) => setExpanded(e.currentTarget.open)}>
      <summary className="cursor-pointer font-bold">Seeing a doctor outside the network?</summary>
      <p className="mt-2 text-small">
        Share this referral with a secure link. You arrange the visit yourself, and the doctor can reply without an
        account. Your name and your referring doctor&apos;s name are always included.
      </p>

      {active && (
        <div className="mt-4">
          <p className="font-bold">A link is active until {when(active.expiresAt)}.</p>
          <p>
            {active.approvedFields.length
              ? `It shows: ${SHARE_FIELDS.filter((f) => active.approvedFields.includes(f.id)).map((f) => f.label.toLowerCase()).join(", ")}.`
              : "It shows no health details."}
          </p>
          {url ? (
            <>
              <label className="label mt-3" htmlFor="secure-link">Your secure link</label>
              <input id="secure-link" className="field" readOnly value={url} onFocus={(e) => e.target.select()} />
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-small" onClick={copy}>Copy link</button>
                <a href={url} target="_blank" rel="noreferrer" className="btn btn-small">Open as the outside doctor</a>
              </div>
              <p className="mt-2 text-small">Copy it now. Doc-Ko can&apos;t show it again later.</p>
            </>
          ) : (
            <p className="mt-2 text-small">Lost the address? Make a new link below, and the old one stops working.</p>
          )}
          <button
            type="button"
            className="btn btn-small mt-3"
            disabled={pending}
            onClick={() => run(() => revokeShareLink(active.id), () => setToken(null))}
          >
            Revoke link
          </button>
        </div>
      )}

      {!url && (
        <>
          <ShareChecklist values={health} selected={fields} onChange={setFields} />
          <button
            type="button"
            className="btn btn-primary mt-4 w-full"
            disabled={pending}
            onClick={() => run(() => createShareLink(referralId, fields), (r) => setToken(r.token ?? null))}
          >
            {pending ? "Saving" : active ? "Make a new link" : "Create secure link"}
          </button>
        </>
      )}
    </details>
  );
}
