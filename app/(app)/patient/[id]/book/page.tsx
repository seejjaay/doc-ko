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
  const patient = world.patient(user.id)!;

  if (statusOf(referral) !== "to_book") {
    return (
      <>
        <PageHead title={referral.appointment ? "This referral is booked" : "This referral already has a reply"} />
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
        recommendedId={referral.recommendedDoctorId}
        recommendedBy={world.doctor(referral.referrerId)!.name}
        health={{ reason: referral.reason, history: patient.history, medications: patient.medications, allergies: patient.allergies }}
        initialSlotId={typeof slot === "string" ? slot : null}
        initialDoctorId={typeof wanted === "string" ? wanted : undefined}
      />
    </>
  );
}
