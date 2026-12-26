import Link from "next/link";

export function InboxTabs({ active }: { active: "updates" | "messages" }) {
  const tab = (key: "updates" | "messages", href: string, label: string) => (
    <Link href={href} aria-current={active === key ? "page" : undefined} className={`btn btn-small flex-1 ${active === key ? "btn-primary" : ""}`}>
      {label}
    </Link>
  );
  return (
    <nav aria-label="Inbox" className="mb-5 flex gap-2">
      {tab("updates", "/inbox", "Updates")}
      {tab("messages", "/messages", "Messages")}
    </nav>
  );
}
