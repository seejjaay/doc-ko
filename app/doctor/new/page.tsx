import { ReferralForm } from "@/components/doctor-forms";
import { Back } from "@/components/parts";
import { requireDemo } from "@/lib/demo";
import { loadPeople } from "@/lib/queries";

export const metadata = { title: "New referral" };

export default async function NewReferral() {
  await requireDemo();
  const { doctors, patients } = await loadPeople();
  return (
    <>
      <Back href="/doctor">All referrals</Back>
      <h1>New referral</h1>
      <ReferralForm
        patients={patients.map(({ id, name }) => ({ id, name }))}
        specialists={doctors.filter((d) => d.role === "specialist")}
      />
    </>
  );
}
