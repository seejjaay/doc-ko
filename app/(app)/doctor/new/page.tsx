import { ReferralForm } from "@/components/doctor-forms";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadPeople } from "@/lib/queries";

export const metadata = { title: "New referral" };

export default async function NewReferral() {
  await requireUser("doctor");
  const { doctors, patients } = await loadPeople();
  return (
    <>
      <PageHead title="New referral" back={{ href: "/doctor", label: "referrals" }} />
      <ReferralForm
        patients={patients.map(({ id, name }) => ({ id, name }))}
        specialists={doctors.filter((d) => d.role === "specialist")}
      />
    </>
  );
}
