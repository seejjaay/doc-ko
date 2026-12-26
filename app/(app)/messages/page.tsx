import Link from "next/link";
import { InboxTabs } from "@/components/inbox-tabs";
import { Avatar, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo, loadThreads } from "@/lib/queries";

export const metadata = { title: "Messages" };

export default async function Messages() {
  const { user, demo } = await requireUser();
  const [world, threads] = await Promise.all([loadDemo(demo, user), loadThreads(demo, user)]);
  const name = (id: string) => world.doctor(id)?.name ?? world.patient(id)?.name ?? "";
  // Newest conversation first; ones not started yet after those.
  const sorted = [...threads].sort((a, b) => (b.messages.at(-1)?.createdAt ?? "").localeCompare(a.messages.at(-1)?.createdAt ?? ""));

  return (
    <>
      <PageHead title="Messages" />
      <InboxTabs active="messages" />
      <ul className="grid gap-3">
        {sorted.map((t) => (
          <li key={t.id}>
            <Link href={`/messages/${t.id}`} className={`card card-link flex gap-4 ${t.unread ? "!border-sky !bg-sky-tint" : ""}`}>
              <Avatar name={name(t.otherId)} />
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2">
                  <span className="font-extrabold">{name(t.otherId)}</span>
                  {t.unread > 0 && <span className="chip chip-to_book">{t.unread} new</span>}
                </span>
                {t.kind === "doctors" && <span className="block text-small text-primary">Doctors only, about {name(t.patientId)}</span>}
                <span className="block truncate text-small text-muted">{t.messages.at(-1)?.body ?? "No messages yet"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!threads.length && <Empty>You can message someone once a booking or referral connects you.</Empty>}
      {user.role === "patient" && threads.length > 0 && (
        <p className="mt-5 text-small text-muted">
          When a message arrives, you&apos;re also told by text and email (simulated). Messages aren&apos;t for emergencies.
        </p>
      )}
    </>
  );
}
