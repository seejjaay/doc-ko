import { BookingPicker } from "@/components/booking";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";
import { scheduleSummary } from "@/lib/rules";

export const metadata = { title: "Book an appointment" };

export default async function FindDoctor({ searchParams }: PageProps<"/patient/find">) {
  const { user, demo } = await requireUser("patient");
  const { specialty, doctor, q, filters } = await searchParams;
  const world = await loadDemo(demo, user);
  const open = world.open(true);
  const options = world.doctors.map((d) => ({ doctor: d, slots: open.filter((s) => s.doctorId === d.id) }));
  const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

  return (
    <>
      <PageHead title="Book an appointment" sub="Choose what you need. No referral required." />
      <BookingPicker
        key={`${one(specialty)}|${one(q)}|${one(doctor)}`}
        referralId={null}
        options={options}
        schedules={Object.fromEntries(options.map((o) => [o.doctor.id, scheduleSummary(o.slots)]))}
        // A hidden profile isn't searched.
        focus={Object.fromEntries(world.doctors.map((d) => [d.id, world.profile(d.id)?.isPublic ? world.profile(d.id)!.focus : ""]))}
        recommendedId={null}
        initialSlotId={null}
        initialDoctorId={one(doctor) || undefined}
        initialFilter={{ specialty: one(specialty), query: one(q).slice(0, 60) }}
        filtersOpen={one(filters) === "1"}
      />
    </>
  );
}
