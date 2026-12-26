import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingPicker } from "@/components/booking";
import { Back } from "@/components/parts";
import { requireDemo } from "@/lib/demo";
import { loadDemo } from "@/lib/queries";
import { optionsFor, statusOf } from "@/lib/rules";

export const metadata = { title: "Choose a specialist" };

export default async function Book({ params, searchParams }: PageProps<"/patient/[id]/book">) {
  const demo = await requireDemo();
  const [{ id }, { slot }] = await Promise.all([params, searchParams]);
  const world = await loadDemo(demo);
  const referral = world.referrals.find((r) => r.id === id) ?? redirect("/patient");
  const patient = world.patient(referral.patientId)!;

  if (statusOf(referral) !== "to_book") {
    return (
      <>
        <h1>{referral.appointment ? "This referral is booked" : "This referral already has a reply"}</h1>
        <Link href={`/patient/${referral.id}`} className="btn btn-primary mt-5">See the referral</Link>
      </>
    );
  }

  return (
    <>
      <Back href={`/patient/${referral.id}`}>Back to the referral</Back>
      <h1>{referral.specialty}</h1>
      <BookingPicker
        referralId={referral.id}
        patientId={patient.id}
        options={optionsFor(referral.specialty, world.doctors, world.open(referral.onlineAllowed))}
        recommendedId={referral.recommendedDoctorId}
        recommendedBy={world.doctor(referral.referrerId)!.name}
        health={{
          reason: referral.reason,
          history: patient.history,
          medications: patient.medications,
          allergies: patient.allergies,
        }}
        initialSlotId={typeof slot === "string" ? slot : null}
      />
    </>
  );
}
