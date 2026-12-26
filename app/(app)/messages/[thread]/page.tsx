import Link from "next/link";
import { redirect } from "next/navigation";
import { Composer, MarkRead } from "@/components/chat";
import { Avatar } from "@/components/ui";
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
    // A chat fills the window: the messages scroll and the box stays at the bottom.
    <section className="flex flex-col lg:h-[calc(100dvh-9rem)] lg:rounded-3xl lg:border lg:border-line lg:bg-white lg:p-5">
      <Link href="/messages" className="mb-3 text-small font-bold text-primary lg:hidden">Back to messages</Link>
      <header className="flex items-center gap-3 border-b border-line pb-3">
        <Avatar name={name(thread.otherId)} />
        <div>
          <h2>{name(thread.otherId)}</h2>
          {thread.kind === "doctors" && <p className="text-small text-muted">Private to you two, about {name(thread.patientId)}.</p>}
        </div>
      </header>
      {thread.kind === "patient" && (
        <p className="mt-3 rounded-xl bg-butter-tint px-3 py-2 text-small">
          Not for emergencies. In an emergency, go to the nearest emergency room.
        </p>
      )}
      <ol className="flex min-h-40 flex-1 flex-col gap-3 py-4 lg:overflow-y-auto" aria-label="Messages" aria-live="polite">
        {thread.messages.map((m) => {
          const mine = m.senderId === user.id;
          return (
            <li key={m.id} className={`max-w-[85%] rounded-2xl p-4 ${mine ? "self-end bg-primary text-white" : "self-start border border-line bg-white"}`}>
              <span className="sr-only">{mine ? "You" : name(m.senderId)}: </span>
              <p className="whitespace-pre-line break-words">{m.body}</p>
              <p className={`mt-1 text-small ${mine ? "text-white/80" : "text-muted"}`}>{when(m.createdAt)}</p>
            </li>
          );
        })}
        {!thread.messages.length && <li className="m-auto text-muted">No messages yet.</li>}
      </ol>
      {thread.canSend ? <Composer key={thread.id} thread={thread.id} /> : <p className="card">This conversation is closed.</p>}
      <MarkRead thread={thread.id} latest={thread.messages.at(-1)?.id ?? ""} />
    </section>
  );
}
