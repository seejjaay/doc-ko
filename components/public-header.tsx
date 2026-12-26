import Link from "next/link";
import { Logo } from "./logo";

export function PublicHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4">
      <Link href="/" className="flex items-center gap-2 text-lead font-extrabold no-underline">
        <Logo />
        Doc-Ko <span className="chip chip-sample">Sample data</span>
      </Link>
      <Link href="/signin" className="btn btn-small">Sign in</Link>
    </header>
  );
}
