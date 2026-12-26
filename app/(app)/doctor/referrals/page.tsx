import Link from "next/link";
import { Chip, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { day } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { BLOCKER_LABEL, isOutside, statusOf } from "@/lib/rules";
import type { Referral } from "@/lib/types";

export const metadata = { title: "Referrals" };

export default async function SentReferrals() {
  const { user, demo } = await requireUser("doctor");
  const world = await loadDemo(demo, user);
  const stuck = (r: Referral) => statusOf(r) === "to_book" && !!r.blocker;
  const attention = world.referrals.filter(stuck);
  const rest = world.referrals.filter((r) => !stuck(r));

  const card = (r: Referral) => (
    <li key={r.id}>
      <Link href={`/doctor/referrals/${r.id}`} className={`card card-link ${stuck(r) ? "card-attention" : ""}`}>
        <span className="flex items-start justify-between gap-3">
          <span className="text-lead font-extrabold">{world.patient(r.patientId)?.name}</span>
          <Chip status={statusOf(r)} />
        </span>
        <span className="mt-1 block text-muted">{r.specialty}, sent {day(r.createdAt)}</span>
        {stuck(r) && <span className="mt-1 block font-bold">Stuck: {BLOCKER_LABEL[r.blocker!.reason]}</span>}
        {stuck(r) && r.blocker?.question && !r.blocker.answer && <span className="block">A question is waiting for you</span>}
        {isOutside(r, world.now) && <span className="chip mt-2">Outside doctor</span>}
      </Link>
    </li>
  );

  return (
    <>
      <PageHead title="Referrals" sub="Patients you've sent to another doctor, and where each one stands." />
      <Link href="/doctor/referrals/new" className="btn btn-primary mb-10 w-full sm:w-auto">Refer a patient</Link>
      {attention.length > 0 && (
        <section className="mb-10">
          <h2>Needs attention</h2>
          <ul className="mt-4 grid gap-4">{attention.map(card)}</ul>
        </section>
      )}
      <section>
        <h2>{attention.length ? "Everything else" : "All referrals"}</h2>
        <ul className="mt-4 grid gap-4">{rest.map(card)}</ul>
        {!world.referrals.length && <div className="mt-4"><Empty>You haven&apos;t referred anyone yet.</Empty></div>}
      </section>
    </>
  );
}
