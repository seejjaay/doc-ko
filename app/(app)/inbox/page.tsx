import { openNotice } from "@/app/actions";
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
          </li>
        ))}
      </ul>
      {!notices.length && <Empty>Nothing here yet. Updates about your referrals and visits arrive here.</Empty>}
    </>
  );
}
