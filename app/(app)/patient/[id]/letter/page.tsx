import { redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { day } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { URGENCY_LABEL } from "@/lib/rules";

export const metadata = { title: "Referral letter" };

export default async function Letter({ params }: PageProps<"/patient/[id]/letter">) {
  const { user, demo } = await requireUser("patient");
  const { id } = await params;
  const world = await loadDemo(demo, user);
  const referral = world.referrals.find((r) => r.id === id) ?? redirect("/patient");
  const referrer = world.doctor(referral.referrerId)!;
  const patient = world.patient(user.id)!;

  return (
    <>
      <div className="no-print">
        <PageHead title="Referral letter" back={{ href: `/patient/${referral.id}`, label: "the referral" }} />
      </div>
      <article className="card">
        {/* Always on the page and on paper: everyone here is invented. */}
        <p className="chip chip-sample">Sample only. Not a real medical document.</p>
        <p className="mt-5 text-small text-muted">{day(referral.createdAt)}</p>
        <h2 className="mt-1">Referral to {referral.specialty.toLowerCase()}</h2>
        <p className="mt-4">To the receiving doctor,</p>
        <p className="mt-3">
          I am referring {patient.name}, aged {patient.age}, for an evaluation in {referral.specialty.toLowerCase()}.
        </p>
        <dl className="rows mt-4">
          <div><dt>Reason</dt><dd>{referral.reason}</dd></div>
          <div><dt>Urgency</dt><dd>{URGENCY_LABEL[referral.urgency]}</dd></div>
        </dl>
        <p className="mt-6 font-bold">{referrer.name}</p>
        <p className="text-small text-muted">{referrer.specialty}, {referrer.hospital}</p>
      </article>
      <PrintButton />
    </>
  );
}
