"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { resetDemo, signInAs } from "@/app/actions";
import { DEMO_ACCOUNTS, HOME, ROLE_LABEL } from "@/lib/accounts";
import type { Role } from "@/lib/types";
import { useAction } from "./actions-ui";

/** Two taps to become someone else, so one person can walk the whole referral story. */
export function SwitchAccount({ currentId, className = "btn btn-small", children }: {
  currentId: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} aria-label="Switch account" onClick={() => dialog.current?.showModal()}>
        {children ?? "Switch account"}
      </button>
      <dialog ref={dialog} className="dialog" aria-label="Switch account">
        <div className="flex items-center justify-between gap-3">
          <h2>Switch account</h2>
          <button type="button" className="btn btn-small" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {(["patient", "doctor"] as Role[]).map((role) => (
          <section key={role} className="mt-4">
            <h3 className="text-small text-muted">{ROLE_LABEL[role]}</h3>
            <ul className="mt-2 grid gap-2">
              {DEMO_ACCOUNTS.filter((a) => a.role === role).map((a) => (
                <li key={a.id}>
                  <form action={signInAs.bind(null, a.id)} onSubmit={() => dialog.current?.close()}>
                    <button className="btn btn-small w-full !justify-between" aria-current={a.id === currentId ? "true" : undefined}>
                      <span>{a.name}</span>
                      <span className="font-normal text-muted">{a.id === currentId ? "Signed in" : ""}</span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </dialog>
    </>
  );
}

export function ResetButton({ role, className = "btn" }: { role: Role; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const path = usePathname();
  const { run, pending } = useAction();
  const [resets, setResets] = useState(0);

  // The dialog stays up until the fresh data is on screen, so nothing stale can be tapped.
  useEffect(() => {
    if (resets) dialog.current?.close();
  }, [resets]);

  return (
    <>
      <button type="button" className={className} onClick={() => dialog.current?.showModal()}>
        Reset demo data
      </button>
      <dialog ref={dialog} className="dialog" aria-label="Reset demo data">
        <h2>Reset demo data?</h2>
        <p className="mt-2">Bookings, notes, messages and new referrals in your copy go back to how they started.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>Keep my data</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={() =>
              run(resetDemo, () => {
                setResets((n) => n + 1);
                // Navigating to the page already open could override a tap made right after the reset.
                if (path !== HOME[role]) router.push(HOME[role]);
              })
            }
          >
            {pending ? "Resetting" : "Reset demo data"}
          </button>
        </div>
      </dialog>
    </>
  );
}
