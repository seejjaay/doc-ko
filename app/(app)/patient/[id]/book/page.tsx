import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingPicker } from "@/components/booking";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";
import { optionsFor, scheduleSummary, statusOf } from "@/lib/rules";

export const metadata = { title: "Book a visit" };

export default async function Book({ params, searchParams }: PageProps<"/patient/[id]/book">) {
  const { user, demo } = await requireUser("patient");
  const [{ id }, { slot, doctor: wanted }] = await Promise.all([params, searchParams]);
  const world = await loadDemo(demo, user);
  const referral = world.referrals.find((r) => r.id === id) ?? redirect("/patient");

  if (statusOf(referral) !== "to_book") {
    return (
      <>
        <PageHead title="This referral is booked" />
        <Link href={`/patient/${referral.id}`} className="btn btn-primary">See the referral</Link>
      </>
    );
  }

  // Whoever sent the referral isn't one of the choices.
  const others = world.doctors.filter((d) => d.id !== referral.referrerId);
  const options = optionsFor(referral.specialty, others, world.open(referral.onlineAllowed));
  return (
    <>
      <PageHead title={referral.specialty} back={{ href: `/patient/${referral.id}`, label: "the referral" }} />
      <BookingPicker
        referralId={referral.id}
        options={options}
        schedules={Object.fromEntries(options.map((o) => [o.doctor.id, scheduleSummary(o.slots)]))}
        focus={Object.fromEntries(options.map((o) => [o.doctor.id, world.profile(o.doctor.id)?.isPublic ? world.profile(o.doctor.id)!.focus : ""]))}
        recommendedId={referral.recommendedDoctorId}
        recommendedBy={world.doctor(referral.referrerId)!.name}
        reason={referral.reason}
        initialSlotId={typeof slot === "string" ? slot : null}
        initialDoctorId={typeof wanted === "string" ? wanted : undefined}
      />
    </>
  );
}
