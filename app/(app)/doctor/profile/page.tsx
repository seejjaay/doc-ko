import { ProfileForm } from "@/components/doctor-forms";
import { ProfileView } from "@/components/profile-view";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";

export const metadata = { title: "Your profile" };

export default async function MyProfile() {
  const { user, demo } = await requireUser("doctor");
  const world = await loadDemo(demo, user);
  const doctor = world.doctor(user.id)!;
  const profile = world.profile(user.id);

  return (
    <>
      <PageHead title="Your profile" back={{ href: "/account", label: "account" }} sub="Patients read this when choosing a doctor." />
      <ProfileForm saved={profile ?? { doctorId: user.id, about: "", focus: "", languages: "", years: 0, feePhp: doctor.feePhp, isPublic: true }} />
      <h2 className="mt-10">What patients see</h2>
      <div className="mt-4">
        <ProfileView doctor={doctor} profile={profile} open={world.open(true).filter((s) => s.doctorId === user.id)} />
      </div>
    </>
  );
}
