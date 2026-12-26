"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { enter, resetDemo } from "@/app/actions";
import { useAction } from "./actions-ui";

const ROLES = [
  { id: "patient", label: "Patient", sheet: "bg-paper" },
  { id: "doctor", label: "Referring doctor", sheet: "bg-pink" },
  { id: "specialist", label: "Specialist", sheet: "bg-canary" },
] as const;

export function Header() {
  const path = usePathname();
  const section = path.split("/")[1] ?? "";
  const outside = section === "s";
  const inDemo = ["patient", "doctor", "specialist", "phone"].includes(section);

  return (
    <header className="mx-auto w-full max-w-3xl px-4 pt-4">
      {inDemo && <AutoRefresh />}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {outside ? (
          <p className="font-display text-card font-extrabold">Doc-Ko</p>
        ) : (
          <Link href="/" className="font-display text-card font-extrabold no-underline">Doc-Ko</Link>
        )}
        <div className="flex items-center gap-2">
          <span className="stamp">Sample data</span>
          {inDemo && (
            <>
              <Link href="/phone" className="btn btn-small">On your phone</Link>
              <ResetButton home={`/${section === "phone" ? "" : section}`} />
            </>
          )}
        </div>
      </div>
      {!outside && (
        <nav aria-label="Switch demo role" className="mt-3 flex gap-1 border-b-2 border-ink">
          {ROLES.map((role) => (
            <form key={role.id} action={enter.bind(null, role.id)} className="flex-1">
              <button
                aria-current={section === role.id ? "page" : undefined}
                className={`w-full cursor-pointer rounded-t-md border-2 border-b-0 px-2 py-2 text-small font-bold ${role.sheet} ${
                  section === role.id ? "border-ink pb-3" : "mt-1 border-transparent opacity-80"
                }`}
              >
                {role.label}
              </button>
            </form>
          ))}
        </nav>
      )}
    </header>
  );
}

/** Keeps an open screen in step with what the other roles just did. */
function AutoRefresh() {
  const router = useRouter();
  const [refreshing, start] = useTransition();
  const busy = useRef(false);
  useEffect(() => {
    busy.current = refreshing;
  }, [refreshing]);
  useEffect(() => {
    // Skips a turn while the last refresh is still loading, so slow connections don't pile them up.
    const timer = setInterval(() => {
      if (!busy.current && document.visibilityState === "visible") start(() => router.refresh());
    }, 5000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

function ResetButton({ home }: { home: string }) {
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
      <button type="button" className="btn btn-small" onClick={() => dialog.current?.showModal()}>
        Reset demo data
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby="reset-title">
        <h2 id="reset-title">Reset demo data?</h2>
        <p className="mt-2">Bookings, notes and new referrals in your copy go back to how they started.</p>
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
                if (path !== home) router.push(home);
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
