import { enter } from "./actions";

const ROLES = [
  { id: "patient", copy: "copy-patient", title: "I'm a patient", text: "Compare specialists, book, and choose what gets shared." },
  { id: "doctor", copy: "copy-doctor", title: "I'm the referring doctor", text: "Send a referral and see where it stands." },
  { id: "specialist", copy: "copy-specialist", title: "I'm the specialist", text: "See what the patient approved and send a note back." },
] as const;

export default function Home() {
  return (
    <>
      <h1>Your doctor, your choice.</h1>
      <p className="mt-3 max-w-xl text-lead">
        When your doctor says you need to see someone else, Doc-Ko carries the referral through, so you don&apos;t start
        over.
      </p>

      <ul className="mt-8 grid gap-5">
        {ROLES.map((role) => (
          <li key={role.id} className={`stack ${role.copy}`}>
            <form action={enter.bind(null, role.id)}>
              <button className="slip block w-full cursor-pointer text-left hover:underline">
                <span className="block font-display text-card font-bold">{role.title}</span>
                <span className="block">{role.text}</span>
              </button>
            </form>
          </li>
        ))}
      </ul>

      <h2 className="mt-10">Try the whole story</h2>
      <ol className="mt-3 list-decimal space-y-1 pl-6">
        <li>As the referring doctor, send Ana a cardiology referral.</li>
        <li>As the patient, open it, skip ahead three days and choose &quot;Too expensive&quot;.</li>
        <li>Book a lower-cost doctor and tick what to share.</li>
        <li>As the specialist, mark the visit as seen and send a note.</li>
        <li>Back as the referring doctor, read the note.</li>
      </ol>
    </>
  );
}
