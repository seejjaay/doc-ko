import { InboxTabs } from "@/components/inbox-tabs";
import { MessagesColumns, ThreadList, ThreadStrip, type ThreadRow } from "@/components/thread-list";
import { Empty } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo, loadThreads } from "@/lib/queries";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const { user, demo } = await requireUser();
  const [world, threads] = await Promise.all([loadDemo(demo, user), loadThreads(demo, user)]);
  const name = (id: string) => world.doctor(id)?.name ?? world.patient(id)?.name ?? "";
  // Newest conversation first; ones not started yet after those.
  const rows: ThreadRow[] = [...threads]
    .sort((a, b) => (b.messages.at(-1)?.createdAt ?? "").localeCompare(a.messages.at(-1)?.createdAt ?? ""))
    .map((t) => ({
      id: t.id,
      name: name(t.otherId),
      about: t.kind === "doctors" ? name(t.patientId) : null,
      preview: t.messages.at(-1)?.body ?? "No messages yet",
      unread: t.unread,
    }));

  return (
    <MessagesColumns
      list={
        <>
          <h1 className="mb-4 !text-card">Messages</h1>
          <InboxTabs active="messages" />
          <ThreadList rows={rows} />
          {!rows.length && <Empty>You can message someone once a booking or referral connects you.</Empty>}
          {user.role === "patient" && rows.length > 0 && (
            <p className="mt-4 text-small text-muted">
              When a message arrives, you&apos;re also told by text and email (simulated). Messages aren&apos;t for emergencies.
            </p>
          )}
        </>
      }
    >
      <ThreadStrip rows={rows} />
      {children}
    </MessagesColumns>
  );
}
