import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-2xl px-5 py-16">
      <h1>Page not found</h1>
      <p className="mt-3">That address doesn&apos;t match anything in Doc-Ko.</p>
      <Link href="/" className="btn btn-primary mt-5">Go to the start page</Link>
    </main>
  );
}
