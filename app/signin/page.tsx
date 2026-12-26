import { redirect } from "next/navigation";
import Link from "next/link";
import { LoginForm, MobileForm } from "@/components/login-form";
import { Logo } from "@/components/logo";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, HOME, ROLE_LABEL } from "@/lib/accounts";
import { currentUser } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { cookies } from "next/headers";
import { findDemo } from "@/lib/demo";
import { signInAs } from "../actions";

export const metadata = { title: "Sign in" };

export default async function SignIn() {
  const user = await currentUser();
  const demo = (await cookies()).get("dk_demo")?.value;
  // Signed in with a demo copy that still exists: go straight home.
  if (user && demo && (await findDemo(demo))) redirect(HOME[user.role]);

  return (
    <main id="main" className="mx-auto grid max-w-5xl gap-10 px-5 py-10 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:py-20">
      <div>
        <p className="flex items-center gap-2 text-card font-extrabold">
          <Logo className="size-11" />
          Doc-Ko <span className="chip chip-sample">Sample data</span>
        </p>
        <h1 className="mt-8">
          Your doctor, <span className="text-primary">your choice.</span>
        </h1>
        <p className="mt-4 text-lead text-muted">
          Book a doctor in a few taps. And when your doctor refers you to someone else, Doc-Ko carries the referral
          through, so you don&apos;t start over.
        </p>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
          <Link href="/" className="font-bold text-primary underline">Browse doctors without signing in</Link>
          <Link href="/signup" className="font-bold text-primary underline">New here? Sign up</Link>
        </p>
      </div>

      <div className="grid gap-5 content-start lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <section className="card">
          <h2>Sign in with one tap</h2>
          {(["patient", "doctor"] as Role[]).map((role) => (
            <div key={role} className="mt-5">
              <h3 className="text-small text-muted">{ROLE_LABEL[role]}</h3>
              <ul className={`mt-2 grid gap-2 ${role === "doctor" ? "sm:grid-cols-2" : ""}`}>
                {DEMO_ACCOUNTS.filter((a) => a.role === role).map((a) => (
                  <li key={a.id}>
                    <form action={signInAs.bind(null, a.id)} className="h-full">
                      <button className="btn h-full w-full !flex-col !items-start !gap-0 text-left">
                        <span>{a.name}</span>
                        <span className="text-small font-normal text-muted">{a.about}</span>
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="card">
          <h2>Patients: use your mobile number</h2>
          <p className="mt-1 text-small text-muted">
            Sample numbers: <strong>0900 000 0001</strong> (Ana) and <strong>0900 000 0002</strong> (Ben). Nothing is texted.
          </p>
          <MobileForm />
        </section>

        <section className="card">
          <h2>Doctors: email and password</h2>
          <p className="mt-1 text-small text-muted">
            Every doctor account is <strong>name@doc-ko.example</strong> with the password <strong>{DEMO_PASSWORD}</strong>.
          </p>
          <LoginForm />
        </section>
      </div>
      {/* After the sign-in buttons on a phone, under the introduction on a wide screen. */}
      <div>
        <h2>Try the whole story</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-6">
          <li>As Ana, book a visit with Dr. Tansay.</li>
          <li>As Dr. Tansay, mark it as seen and refer Ana to cardiology.</li>
          <li>As Ana, open the referral, skip ahead three days and choose &quot;Too expensive&quot;.</li>
          <li>Book a lower-cost doctor and review what will be sent.</li>
          <li>As that doctor, mark the visit as seen and send a note.</li>
          <li>As Dr. Tansay, read the note.</li>
        </ol>
        <p className="mt-3">Short on time? Ana already has a cardiology referral waiting.</p>
        <p className="mt-10 text-small text-muted">
          Every person and doctor here is made up. Doc-Ko gives no medical advice or diagnosis.{" "}
          <a href="https://github.com/seejjaay/doc-ko" className="underline">Source code on GitHub</a>
        </p>
      </div>
    </main>
  );
}
