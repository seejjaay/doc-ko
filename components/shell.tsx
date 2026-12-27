"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { signOut } from "@/app/actions";
import { ROLE_LABEL } from "@/lib/accounts";
import type { Role, User } from "@/lib/types";
import { ResetButton, SwitchAccount } from "./dialogs";
import { Logo } from "./logo";
import { Avatar } from "./ui";

const ICONS = {
  home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z",
  plus: "M12 5v14M5 12h14",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  send: "M4 12h13M12 6l6 6-6 6",
  clock: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
  inbox: "M4 13h4l1 3h6l1-3h4M5 5h14l2 8v6H3v-6z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8c1-4 4-5 7-5s6 1 7 5",
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

const NAV: Record<Role, { href: string; label: string; icon: keyof typeof ICONS }[]> = {
  patient: [
    { href: "/patient", label: "Home", icon: "home" },
    { href: "/patient/find", label: "Book", icon: "plus" },
  ],
  doctor: [
    { href: "/doctor", label: "Visits", icon: "home" },
    { href: "/doctor/referrals", label: "Referrals", icon: "send" },
    { href: "/doctor/times", label: "Schedule", icon: "clock" },
  ],
};

export function Shell({ user, unread, children }: { user: User; unread: number; children: React.ReactNode }) {
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const items = [...NAV[user.role], { href: "/inbox", label: "Inbox", icon: "inbox" as const }, { href: "/account", label: "Account", icon: "user" as const }];
  // The longest matching address wins, so "/patient/find" doesn't also light up "Home".
  // Messages sit beside updates, inside the inbox.
  const here = path.startsWith("/messages") ? "/inbox" : path;
  const active = items.filter((i) => here === i.href || here.startsWith(`${i.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const link = (item: (typeof items)[number], compact: boolean) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={() => drawer.current?.close()}
      aria-current={active === item.href ? "page" : undefined}
      className={`relative flex items-center rounded-xl font-bold no-underline ${
        compact ? "flex-1 flex-col gap-0.5 py-2 text-small" : "gap-3 px-3 py-2.5"
      } ${active === item.href ? "bg-sky-tint text-primary" : "text-muted hover:bg-sky-tint/60"}`}
    >
      <Icon name={item.icon} />
      {item.label}
      {item.href === "/inbox" && unread > 0 && (
        <span className={`rounded-full bg-sun px-1.5 text-small font-extrabold leading-tight text-navy ${compact ? "absolute left-1/2 top-1 ml-1" : "ml-auto"}`}>
          {unread}
          <span className="sr-only"> unread</span>
        </span>
      )}
    </Link>
  );

  return (
    <div className="min-h-dvh">
      <AutoRefresh />
      <header className="app-bar border-b border-transparent lg:border-line lg:bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 pt-4 lg:px-10 lg:py-3">
          <button type="button" className="btn btn-small !min-h-11 !w-11 !px-0" aria-label="Open menu" onClick={() => drawer.current?.showModal()}>
            <Icon name="menu" />
          </button>
          <p className="flex flex-1 flex-wrap items-center gap-x-2 text-lead font-extrabold">
            <Logo />
            Doc-Ko <span className="chip chip-sample">Sample data</span>
          </p>
          <SwitchAccount currentId={user.id} className="cursor-pointer rounded-full shadow-md ring-2 ring-white">
            <Avatar name={user.name} />
          </SwitchAccount>
        </div>
      </header>

      {/* The side menu: only there when opened. */}
      <dialog ref={drawer} className="drawer" aria-label="Menu" onClick={(e) => e.target === drawer.current && drawer.current?.close()}>
        <div className="flex h-full flex-col gap-1 p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-card font-extrabold"><Logo />Doc-Ko</p>
            <button type="button" className="btn btn-small !w-11 !px-0" aria-label="Close menu" onClick={() => drawer.current?.close()}>
              <Icon name="close" />
            </button>
          </div>
          <nav aria-label="Menu" className="grid gap-1">{items.map((i) => link(i, false))}</nav>
          <div className="mt-auto grid gap-2 pt-6">
            <p className="font-extrabold">{user.name}</p>
            <p className="-mt-2 mb-1 text-small text-muted">{ROLE_LABEL[user.role]}</p>
            <ResetButton role={user.role} className="btn btn-small" />
            <form action={signOut}>
              <button className="btn btn-small btn-danger w-full">Sign out</button>
            </form>
          </div>
        </div>
      </dialog>

      <main id="main" className="mx-auto w-full max-w-2xl px-5 pb-32 pt-5 lg:max-w-3xl lg:px-10 lg:pb-16 lg:pt-10 lg:has-[.page-wide]:max-w-6xl">
        <p className="sr-only">{user.name}, {ROLE_LABEL[user.role].toLowerCase()}</p>
        {children}
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 flex gap-1 rounded-t-3xl bg-white px-3 pb-3 pt-2 shadow-[0_-8px_28px_rgb(47_100_144/0.12)] lg:hidden">
        {items.map((i) => link(i, true))}
      </nav>
    </div>
  );
}

/** Keeps an open screen in step with what the other people just did. */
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
