import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileView } from "@/components/profile-view";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";
import { statusOf } from "@/lib/rules";

export const metadata = { title: "Doctor profile" };

export default async function DoctorProfile({ params, searchParams }: PageProps<"/patient/doctors/[id]">) {
  const { user, demo } = await requireUser("patient");
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  const world = await loadDemo(demo, user);
  const doctor = world.doctor(id) ?? redirect("/patient/find");

  // Came from a referral that can still take this doctor: book against it.
  const referral = world.referrals.find(
    (r) => r.id === from && statusOf(r) === "to_book" && r.specialty === doctor.specialty && r.referrerId !== doctor.id,
  );
  const open = world.open(referral ? referral.onlineAllowed : true).filter((s) => s.doctorId === doctor.id);
  const book = referral
    ? `/patient/${referral.id}/book?doctor=${doctor.id}`
    : `/patient/find?specialty=${encodeURIComponent(doctor.specialty)}&doctor=${doctor.id}`;

  return (
    <>
      <PageHead title="Doctor profile" back={referral ? { href: `/patient/${referral.id}/book`, label: "booking" } : { href: `/patient/find?specialty=${encodeURIComponent(doctor.specialty)}`, label: "doctors" }} />
      <div className="page-wide">
      <ProfileView doctor={doctor} profile={world.profile(doctor.id)} open={open} />
      {open.length > 0 && <Link href={book} className="btn btn-primary mt-6 w-full lg:w-auto">See open times</Link>}
      </div>
    </>
  );
}
