"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="mx-auto max-w-2xl px-5 py-16">
      <h1>Doc-Ko couldn&apos;t load this</h1>
      <p className="mt-3">The demo database may be waking up. Wait a few seconds and try again.</p>
      <button type="button" className="btn btn-primary mt-5" onClick={reset}>Try again</button>
    </main>
  );
}
