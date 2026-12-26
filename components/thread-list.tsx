"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "./avatar";

export type ThreadRow = {
  id: string;
  name: string;
  /** Set for a thread between two doctors: which patient it's about. */
  about: string | null;
  preview: string;
  unread: number;
};

/** Every conversation in one column, with the open one marked. */
export function ThreadList({ rows }: { rows: ThreadRow[] }) {
  const path = usePathname();
  return (
    <ul className="grid gap-2" aria-label="Conversations">
      {rows.map((t) => {
        const open = path === `/messages/${t.id}`;
        return (
          <li key={t.id}>
            <Link
              href={`/messages/${t.id}`}
              aria-current={open ? "page" : undefined}
              className={`card card-link flex items-center gap-3 !rounded-2xl !p-3 ${open ? "!border-primary !bg-sky-tint" : ""}`}
            >
              <Avatar name={t.name} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-extrabold">{t.name}</span>
                  {t.unread > 0 && !open && <span className="chip chip-to_book">{t.unread} new</span>}
                </span>
                {t.about && <span className="block truncate text-small text-primary">Doctors only, about {t.about}</span>}
                <span className={`block truncate text-small ${t.unread && !open ? "font-bold" : "text-muted"}`}>{t.preview}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** On a phone there's no room for the column beside a chat, so the faces go along the top. */
export function ThreadStrip({ rows }: { rows: ThreadRow[] }) {
  const path = usePathname();
  if (path === "/messages" || rows.length < 2) return null;
  return (
    <nav aria-label="Switch conversation" className="-mx-1 mb-4 flex gap-3 overflow-x-auto px-1 pb-2 lg:hidden">
      {rows.map((t) => {
        const open = path === `/messages/${t.id}`;
        return (
          <Link
            key={t.id}
            href={`/messages/${t.id}`}
            aria-current={open ? "page" : undefined}
            aria-label={`${t.name}${t.about ? `, doctors only, about ${t.about}` : ""}${t.unread && !open ? `, ${t.unread} new` : ""}`}
            className="relative flex w-16 shrink-0 flex-col items-center gap-1 text-center no-underline"
          >
            <span className={`rounded-full p-0.5 ${open ? "ring-2 ring-primary" : ""}`}><Avatar name={t.name} /></span>
            {t.unread > 0 && !open && <span className="absolute right-1 top-0 size-3 rounded-full bg-sun ring-2 ring-white" />}
            <span className={`w-full truncate text-small ${open ? "font-extrabold" : "text-muted"}`}>{t.name.replace("Dr. ", "").split(" ").at(-1)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** The list is the whole screen on a phone until a conversation is opened. */
export function MessagesColumns({ list, children }: { list: React.ReactNode; children: React.ReactNode }) {
  const open = usePathname() !== "/messages";
  return (
    <div className="page-wide lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-6">
      <div className={`${open ? "hidden lg:block" : ""} lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto lg:pr-1`}>{list}</div>
      <div className={open ? "" : "hidden lg:block"}>{children}</div>
    </div>
  );
}
