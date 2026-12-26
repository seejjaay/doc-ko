import Form from "next/form";
import Link from "next/link";
import { BookingPicker } from "@/components/booking";
import { DoctorFacts, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";
import { optionsFor, scheduleSummary } from "@/lib/rules";

export const metadata = { title: "Book an appointment" };

export default async function FindDoctor({ searchParams }: PageProps<"/patient/find">) {
  const { user, demo } = await requireUser("patient");
  const { specialty, doctor: wanted, q } = await searchParams;
  const world = await loadDemo(demo, user);
  const patient = world.patient(user.id)!;
  // Family medicine first: it is where most visits start.
  const specialties = [...new Set(world.doctors.map((d) => d.specialty))].sort(
    (a, b) => Number(b === "Family medicine") - Number(a === "Family medicine") || a.localeCompare(b),
  );
  const chosen = specialties.find((s) => s === specialty);
  const options = chosen ? optionsFor(chosen, world.doctors, world.open(true)) : [];
  const query = typeof q === "string" ? q.trim().slice(0, 60).toLowerCase() : "";
  // A hidden profile isn't searched.
  const matches = query
    ? world.doctors.filter((d) => {
        const profile = world.profile(d.id);
        return [d.name, d.specialty, profile?.isPublic ? profile.focus : ""].join(" ").toLowerCase().includes(query);
      })
    : [];

  return (
    <>
      <PageHead title="Book an appointment" sub="Choose what you need. No referral required." />
      <Form action="/patient/find" role="search" className="mb-5">
        <label className="sr-only" htmlFor="q">Search doctors or specialties</label>
        <input id="q" name="q" type="search" maxLength={60} defaultValue={query} placeholder="Search by name, specialty or concern" className="field !rounded-full" />
      </Form>
      <nav aria-label="Specialty" className="flex flex-wrap gap-2">
        {specialties.map((s) => (
          <Link
            key={s}
            href={`/patient/find?specialty=${encodeURIComponent(s)}`}
            aria-current={chosen === s ? "true" : undefined}
            className={`btn btn-small ${chosen === s ? "btn-primary" : ""}`}
            scroll={false}
          >
            {s}
          </Link>
        ))}
      </nav>
      {query && !chosen ? (
        <ul className="mt-6 grid gap-4" aria-label="Search results">
          {matches.map((doctor) => (
            <li key={doctor.id} className="card">
              <DoctorFacts
                doctor={doctor}
                schedule={scheduleSummary(world.open(true).filter((s) => s.doctorId === doctor.id))}
                profileHref={`/patient/doctors/${doctor.id}`}
              />
              <Link href={`/patient/find?specialty=${encodeURIComponent(doctor.specialty)}&doctor=${doctor.id}`} className="btn mt-4 w-full">
                See times
              </Link>
            </li>
          ))}
          {!matches.length && <li><Empty>No doctor matches &quot;{query}&quot;. Try a specialty above.</Empty></li>}
        </ul>
      ) : chosen ? (
        <BookingPicker
          key={chosen}
          referralId={null}
          options={options}
          schedules={Object.fromEntries(options.map((o) => [o.doctor.id, scheduleSummary(o.slots)]))}
          recommendedId={null}
          health={{ reason: "", history: patient.history, medications: patient.medications, allergies: patient.allergies }}
          initialSlotId={null}
          initialDoctorId={typeof wanted === "string" ? wanted : undefined}
        />
      ) : (
        <div className="mt-6"><Empty>Choose a specialty to see who has open times.</Empty></div>
      )}
    </>
  );
}
