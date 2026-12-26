import { connection } from "next/server";
import { ReplyForm } from "@/components/reply-form";
import { when } from "@/lib/format";
import { loadShared } from "@/lib/queries";
import { linkState, pickApproved, SHARE_FIELDS, URGENCY_LABEL } from "@/lib/rules";

export const metadata = { title: "Referral shared with you", robots: { index: false, follow: false } };

const CLOSED = {
  missing: ["This link doesn't work", "Check that you copied the whole address, or ask the patient for a new link."],
  revoked: ["This link has been turned off", "The patient turned it off. Ask them for a new one if you need it."],
  expired: ["This link has expired", "Links work for 7 days. Ask the patient for a new one."],
  replied: ["Your reply was sent", "The referring doctor can read it. This link is now closed."],
} as const;

/** No sign-in and no app navigation: the outside doctor sees this one page. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto max-w-2xl px-5 py-8">
      <p className="mb-8 flex items-center gap-2 text-card font-extrabold">
        Doc-Ko <span className="chip chip-sample">Sample data</span>
      </p>
      {children}
    </main>
  );
}

export default async function SharedReferral({ params }: PageProps<"/s/[token]">) {
  await connection();
  const { token } = await params;
  const shared = await loadShared(token);
  const state = shared ? linkState(shared.link, new Date()) : "missing";

  if (!shared || state !== "active") {
    const [title, text] = CLOSED[state === "active" ? "missing" : state];
    return (
      <Frame>
        <h1>{title}</h1>
        <p className="mt-3">{text}</p>
      </Frame>
    );
  }

  const { link, referral, patient, referrer } = shared;
  const approved = pickApproved(link.approvedFields, {
    reason: `${referral.reason} (Urgency: ${URGENCY_LABEL[referral.urgency]})`,
    history: patient.history,
    medications: patient.medications,
    allergies: patient.allergies,
  });
  const withheld = SHARE_FIELDS.filter((f) => !link.approvedFields.includes(f.id));

  return (
    <Frame>
      <h1>A referral shared with you</h1>
      <p className="mt-2 text-lead">
        {patient.name}, referred by {referrer.name} for {referral.specialty.toLowerCase()}.
      </p>
      <section className="card mt-6">
        <h2>Shared by the patient</h2>
        {approved.length ? (
          <dl className="rows mt-4">
            {approved.map((s) => (
              <div key={s.id}><dt>{s.label}</dt><dd>{s.value}</dd></div>
            ))}
          </dl>
        ) : (
          <p className="mt-2">The patient shared no health details.</p>
        )}
        {withheld.length > 0 && (
          <p className="mt-4 text-small text-muted">Not shared: {withheld.map((f) => f.label.toLowerCase()).join(", ")}.</p>
        )}
      </section>
      <p className="mt-6">
        The patient arranges the visit with you. You can send one reply, until {when(link.expiresAt)}.
      </p>
      <ReplyForm token={token} referrer={referrer.name} />
    </Frame>
  );
}
