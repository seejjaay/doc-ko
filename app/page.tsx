import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Directory } from "@/components/directory";
import { PublicHeader } from "@/components/public-header";
import { HOME } from "@/lib/accounts";
import { currentUser } from "@/lib/auth";
import { findDemo } from "@/lib/demo";
import { publicDemo } from "@/lib/public";
import { loadDirectory } from "@/lib/queries";
import { scheduleSummary } from "@/lib/rules";

export default async function Browse() {
  const user = await currentUser();
  const own = (await cookies()).get("dk_demo")?.value;
  // Signed in with a demo copy that still exists: go straight home.
  if (user && own && (await findDemo(own))) redirect(HOME[user.role]);

  const world = await loadDirectory(await publicDemo());
  const options = world.doctors.map((d) => ({ doctor: d, slots: world.open.filter((s) => s.doctorId === d.id) }));

  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto max-w-6xl px-5 pb-16 pt-4">
        <h1>
          Your doctor, <span className="text-primary">your choice.</span>
        </h1>
        <p className="mt-3 max-w-xl text-lead text-muted">
          Browse doctors and read their profiles. You only need an account when you book.
        </p>
        <p className="mb-8 mt-3 text-small">
          Trying the demo? <Link href="/signin" className="font-bold text-primary underline">Sign in with one tap</Link> as a
          patient or a doctor.
        </p>
        <Directory
          options={options}
          schedules={Object.fromEntries(options.map((o) => [o.doctor.id, scheduleSummary(o.slots)]))}
          // A hidden profile isn't searched.
          focus={Object.fromEntries(world.doctors.map((d) => [d.id, world.profile(d.id)?.isPublic ? world.profile(d.id)!.focus : ""]))}
        />
        <p className="mt-10 text-small text-muted">
          Every person and doctor here is made up. Doc-Ko gives no medical advice or diagnosis.{" "}
          <a href="https://github.com/seejjaay/doc-ko" className="underline">Source code on GitHub</a>
        </p>
      </main>
    </>
  );
}
