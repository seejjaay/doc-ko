import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/auth";
import { countUnread, loadThreads } from "@/lib/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, demo } = await requireUser();
  const [updates, threads] = await Promise.all([countUnread(demo, user.id), loadThreads(demo, user)]);
  return <Shell user={user} unread={updates + threads.filter((t) => t.unread).length}>{children}</Shell>;
}
