import Link from "next/link";
import { BookingPicker } from "@/components/booking";
import { Back } from "@/components/parts";
import { requireDemo } from "@/lib/demo";
import { loadDemo } from "@/lib/queries";
import { optionsFor } from "@/lib/rules";

export const metadata = { title: "Book a doctor" };

export default async function FindDoctor({ searchParams }: PageProps<"/patient/find">) {
  const demo = await requireDemo();
  const { as, specialty } = await searchParams;
  const world = await loadDemo(demo);
  const patient = world.patient(typeof as === "string" ? as : "ana") ?? world.patients[0]!;
  const specialties = [...new Set(world.doctors.filter((d) => d.role === "specialist").map((d) => d.specialty))].sort();
  const chosen = specialties.find((s) => s === specialty);

  return (
    <>
      <Back href={`/patient?as=${patient.id}`}>Your referrals</Back>
      <h1>Book a doctor</h1>
      <p className="mt-2">Booking for {patient.name}. No referral needed.</p>
      <nav aria-label="Specialty" className="mt-4 flex flex-wrap gap-2">
        {specialties.map((s) => (
          <Link
            key={s}
            href={`/patient/find?as=${patient.id}&specialty=${s}`}
            aria-current={chosen === s ? "true" : undefined}
            className={`btn btn-small ${chosen === s ? "btn-primary" : ""}`}
            scroll={false}
          >
            {s}
          </Link>
        ))}
      </nav>
      {chosen ? (
        <BookingPicker
          key={chosen}
          referralId={null}
          patientId={patient.id}
          options={optionsFor(chosen, world.doctors, world.open(true))}
          recommendedId={null}
          health={{ reason: "", history: patient.history, medications: patient.medications, allergies: patient.allergies }}
          initialSlotId={null}
        />
      ) : (
        <p className="mt-6">Choose a specialty to see who has open times.</p>
      )}
    </>
  );
}
