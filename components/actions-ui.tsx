"use client";

import { useRouter } from "next/navigation";
import { createContext, startTransition, useCallback, useContext, useEffect, useState, useTransition } from "react";
import type { Result } from "@/app/actions";

type Toast = { id: number; message: string; ok: boolean };
const ToastContext = createContext<(message: string, ok: boolean) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((message: string, ok: boolean) => setToast({ id: Date.now(), message, ok }), []);

  useEffect(() => {
    if (!toast) return;
    // Clears only this message: a newer one may already be queued behind a screen update.
    const timer = setTimeout(() => setToast((current) => (current?.id === toast.id ? null : current)), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4">
        {toast && (
          <p key={toast.id} className={`rounded-md px-4 py-3 font-bold text-white shadow-lg ${toast.ok ? "bg-ink" : "bg-stamp"}`}>
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** Runs a server action, confirms it on screen and follows the link it returns. */
export function useAction() {
  const show = useContext(ToastContext);
  const router = useRouter();
  const [pending, start] = useTransition();

  // A save that stalls must not leave someone watching a spinner with no way out.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(
      () => show("Still working. If nothing changes, reload the page to check whether it saved.", false),
      10_000,
    );
    return () => clearTimeout(timer);
  }, [pending, show]);

  const run = (action: () => Promise<Result>, onOk?: (result: Result) => void) =>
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

  return { run, pending };
}
