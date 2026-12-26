import Link from "next/link";
import { BookingPicker } from "@/components/booking";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";
import { optionsFor, scheduleSummary } from "@/lib/rules";

export const metadata = { title: "Book a doctor" };

export default async function FindDoctor({ searchParams }: PageProps<"/patient/find">) {
  const { user, demo } = await requireUser("patient");
  const { specialty } = await searchParams;
  const world = await loadDemo(demo, user);
  const patient = world.patient(user.id)!;
  const specialties = [...new Set(world.doctors.filter((d) => d.role === "specialist").map((d) => d.specialty))].sort();
  const chosen = specialties.find((s) => s === specialty);
  const options = chosen ? optionsFor(chosen, world.doctors, world.open(true)) : [];

  return (
    <>
      <PageHead title="Book a doctor" sub="No referral needed." />
      <nav aria-label="Specialty" className="flex flex-wrap gap-2">
        {specialties.map((s) => (
          <Link
            key={s}
            href={`/patient/find?specialty=${s}`}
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
          options={options}
          schedules={Object.fromEntries(options.map((o) => [o.doctor.id, scheduleSummary(o.slots)]))}
          recommendedId={null}
          health={{ reason: "", history: patient.history, medications: patient.medications, allergies: patient.allergies }}
          initialSlotId={null}
        />
      ) : (
        <div className="mt-6"><Empty>Choose a specialty to see who has open times.</Empty></div>
      )}
    </>
  );
}
