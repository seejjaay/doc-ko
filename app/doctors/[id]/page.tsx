import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileView } from "@/components/profile-view";
import { PublicHeader } from "@/components/public-header";
import { currentUser } from "@/lib/auth";
import { publicDemo } from "@/lib/public";
import { loadDirectory } from "@/lib/queries";
import { bookingPath } from "@/lib/rules";

export const metadata = { title: "Doctor profile" };

export default async function PublicProfile({ params }: PageProps<"/doctors/[id]">) {
  const { id } = await params;
  // A signed-in patient has their own version of this page.
  if ((await currentUser())?.role === "patient") redirect(`/patient/doctors/${id}`);
  const world = await loadDirectory(await publicDemo());
  const doctor = world.doctor(id) ?? redirect("/");

  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto max-w-2xl px-5 pb-16 pt-4 lg:max-w-5xl">
        <p className="mb-3">
          <Link href="/" className="text-small font-bold text-primary">Back to doctors</Link>
        </p>
        <h1 className="mb-6">Doctor profile</h1>
        <ProfileView doctor={doctor} profile={world.profile(doctor.id)} open={world.open.filter((s) => s.doctorId === doctor.id)} />
        <Link
          href={`/signup?next=${encodeURIComponent(bookingPath(doctor.specialty, doctor.id))}`}
          className="btn btn-primary mt-6 w-full lg:w-auto"
        >
          Book an appointment
        </Link>
      </main>
    </>
  );
}
