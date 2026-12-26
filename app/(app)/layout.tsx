import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/auth";
import { countUnread } from "@/lib/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, demo } = await requireUser();
  return <Shell user={user} unread={await countUnread(demo, user.id)}>{children}</Shell>;
}
