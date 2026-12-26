"use client";

import { useRouter } from "next/navigation";
import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Result } from "@/app/actions";

type Toast = { id: number; message: string; ok: boolean };
type Toasts = { show: (message: string, ok: boolean) => void; warnIfSilent: (since: number, message: string) => void };
const ToastContext = createContext<Toasts>({ show: () => {}, warnIfSilent: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((message: string, ok: boolean) => setToast({ id: Date.now(), message, ok }), []);
  // Never replaces a message that arrived after `since`, including one still waiting on a screen update.
  const warnIfSilent = useCallback(
    (since: number, message: string) =>
      setToast((current) => (current && current.id >= since ? current : { id: Date.now(), message, ok: false })),
    [],
  );
  const value = useMemo(() => ({ show, warnIfSilent }), [show, warnIfSilent]);

  useEffect(() => {
    if (!toast) return;
    // Clears only this message: a newer one may already be queued behind a screen update.
    const timer = setTimeout(() => setToast((current) => (current?.id === toast.id ? null : current)), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4 lg:bottom-6">
        {toast && (
          <p key={toast.id} className={`rounded-2xl px-5 py-3 font-bold text-white shadow-lg ${toast.ok ? "bg-navy" : "bg-danger"}`}>
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext).show;

/** Runs a server action, confirms it on screen and follows the link it returns. */
export function useAction() {
  const { show, warnIfSilent } = useContext(ToastContext);
  const startedAt = useRef(0);
  const router = useRouter();
  const [pending, start] = useTransition();

  // A save that stalls must not leave someone watching a spinner with no way out.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(
      () => warnIfSilent(startedAt.current, "Still working. If nothing changes, reload the page to check whether it saved."),
      15_000,
    );
    return () => clearTimeout(timer);
  }, [pending, warnIfSilent]);

  const run = (action: () => Promise<Result>, onOk?: (result: Result) => void) => {
    startedAt.current = Date.now();
    start(async () => {
      try {
        const result = await action();
        // A transition, so the message appears together with the updated screen and never before it.
        startTransition(() => {
          show(result.message, result.ok);
          if (!result.ok) return;
          onOk?.(result);
          if (result.href) router.push(result.href);
        });
      } catch {
        show("That didn't save. Check your connection and try again.", false);
      }
    });
  };

  return { run, pending };
}
