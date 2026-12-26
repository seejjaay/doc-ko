import { openNotice } from "@/app/actions";
import { InboxTabs } from "@/components/inbox-tabs";
import { ReadAll } from "@/components/read-all";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { when } from "@/lib/format";
import { loadNotices } from "@/lib/queries";

export const metadata = { title: "Inbox" };

export default async function Inbox() {
  const { user, demo } = await requireUser();
  const notices = await loadNotices(demo, user.id);
  return (
    <>
      <PageHead title="Inbox" />
      <InboxTabs active="updates" />
      {notices.some((n) => !n.readAt) && <ReadAll />}
      <ul className="grid gap-3">
        {notices.map((n) => (
          <li key={n.id}>
            <form action={openNotice.bind(null, n.id)}>
              <button className={`card card-link flex w-full cursor-pointer items-start gap-3 text-left ${n.readAt ? "" : "!border-sky !bg-sky-tint"}`}>
                <span aria-hidden className={`mt-2 size-2.5 shrink-0 rounded-full ${n.readAt ? "bg-line" : "bg-primary"}`} />
                <span>
                  <span className={`block ${n.readAt ? "" : "font-extrabold"}`}>{n.message}</span>
                  <span className="block text-small text-muted">
                    {when(n.createdAt)}
                    {!n.readAt && <span className="sr-only">, unread</span>}
                  </span>
                </span>
              </button>
            </form>
            {user.role === "patient" && (
              <details className="mt-1 px-2 text-small text-muted">
                <summary className="cursor-pointer">Also sent by text and email (simulated)</summary>
                <p className="mt-1">
                  To {user.phone}{user.email ? ` and ${user.email}` : ""}: &quot;You have an update in Doc-Ko. Sign in to read it.&quot;
                </p>
              </details>
            )}
          </li>
        ))}
      </ul>
      {!notices.length && <Empty>Nothing here yet. Updates about your referrals and visits arrive here.</Empty>}
    </>
  );
}
