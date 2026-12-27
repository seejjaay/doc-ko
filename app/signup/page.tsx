import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicHeader } from "@/components/public-header";
import { SignupForm } from "@/components/signup-form";
import { HOME } from "@/lib/accounts";
import { currentUser } from "@/lib/auth";
import { safeNext } from "@/lib/rules";

export const metadata = { title: "Sign up to book" };

export default async function SignUp({ searchParams }: PageProps<"/signup">) {
  const { next } = await searchParams;
  const target = safeNext(next);
  const user = await currentUser();
  if (user) redirect(user.role === "patient" ? target : HOME[user.role]);

  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto grid max-w-md gap-x-12 px-5 pb-16 pt-4 lg:max-w-5xl lg:grid-cols-2 lg:items-start lg:pt-12">
        <div>
        <h1>Sign up to book</h1>
        <p className="mt-3 text-muted">Just your name, age and mobile number. No password.</p>
        <p className="my-5 rounded-2xl bg-butter-tint p-4 text-small">
          This is a demo. Use a made-up name and a number starting <strong>0900</strong>. Please don&apos;t enter your real details.
        </p>
        </div>
        <div>
        <SignupForm next={target} />
        <p className="mt-5">
          Already have an account? <Link href="/signin" className="font-bold text-primary underline">Sign in</Link>
        </p>
        </div>
      </main>
    </>
  );
}
