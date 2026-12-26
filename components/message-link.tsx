import Link from "next/link";

export function MessageLink({ thread, name }: { thread: string; name: string }) {
  return (
    <Link href={`/messages/${thread}`} className="btn btn-small">
      Message {name}
    </Link>
  );
}
