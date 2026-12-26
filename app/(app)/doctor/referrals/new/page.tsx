import { ReferralForm } from "@/components/doctor-forms";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadDemo } from "@/lib/queries";
import { canRefer } from "@/lib/rules";

export const metadata = { title: "Refer a patient" };

export default async function NewReferral({ searchParams }: PageProps<"/doctor/referrals/new">) {
  const { user, demo } = await requireUser("doctor");
  const { patient } = await searchParams;
  const world = await loadDemo(demo, user);
  const mine = world.patients.filter((p) => canRefer(user.id, p, world.appointments));

  return (
    <>
      <PageHead title="Refer a patient" back={{ href: "/doctor/referrals", label: "referrals" }} />
      {mine.length ? (
        <ReferralForm
          patients={mine.map(({ id, name }) => ({ id, name }))}
          specialists={world.doctors.filter((d) => d.id !== user.id)}
          initialPatientId={mine.some((p) => p.id === patient) ? (patient as string) : ""}
        />
      ) : (
        <Empty>You can refer a patient once you&apos;ve marked a visit with them as seen.</Empty>
      )}
    </>
  );
}
