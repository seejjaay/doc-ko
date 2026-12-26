import { redirect } from "next/navigation";
import { Composer, MarkRead } from "@/components/chat";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { when } from "@/lib/format";
import { loadDemo, loadThreads } from "@/lib/queries";

export const metadata = { title: "Conversation" };

export default async function Conversation({ params }: PageProps<"/messages/[thread]">) {
  const { user, demo } = await requireUser();
  const { thread: id } = await params;
  const [world, threads] = await Promise.all([loadDemo(demo, user), loadThreads(demo, user)]);
  // Not in the list means not allowed, whatever the address says.
  const thread = threads.find((t) => t.id === id) ?? redirect("/messages");
  const name = (who: string) => world.doctor(who)?.name ?? world.patient(who)?.name ?? "";

  return (
    <>
      <PageHead
        title={name(thread.otherId)}
        back={{ href: "/messages", label: "messages" }}
        sub={thread.kind === "doctors" ? `Private to you two, about ${name(thread.patientId)}.` : undefined}
      />
      {thread.kind === "patient" && (
        <p className="mb-5 rounded-2xl bg-butter-tint p-4 text-small">
          Not for emergencies. In an emergency, go to the nearest emergency room.
        </p>
      )}
      <ol className="grid gap-3" aria-label="Messages" aria-live="polite">
        {thread.messages.map((m) => {
          const mine = m.senderId === user.id;
          return (
            <li key={m.id} className={`max-w-[85%] rounded-2xl p-4 ${mine ? "justify-self-end bg-primary text-white" : "justify-self-start border border-line bg-white"}`}>
              <span className="sr-only">{mine ? "You" : name(m.senderId)}: </span>
              <p className="whitespace-pre-line break-words">{m.body}</p>
              <p className={`mt-1 text-small ${mine ? "text-white/80" : "text-muted"}`}>{when(m.createdAt)}</p>
            </li>
          );
        })}
      </ol>
      {!thread.messages.length && <p className="card text-muted">No messages yet.</p>}
      {thread.canSend ? <Composer thread={thread.id} /> : <p className="card mt-5">This conversation is closed.</p>}
      <MarkRead thread={thread.id} latest={thread.messages.at(-1)?.id ?? ""} />
    </>
  );
}
