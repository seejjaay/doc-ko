import Link from "next/link";
import { signOut } from "@/app/actions";
import { ResetButton, SwitchAccount } from "@/components/dialogs";
import { PageHead } from "@/components/ui";
import { ROLE_LABEL } from "@/lib/accounts";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Account" };

export default async function Account() {
  const { user } = await requireUser();
  return (
    <>
      <PageHead title="Account" />
      <div className="page-wide split">
      <div>
      <dl className="card rows">
        <div><dt>Name</dt><dd>{user.name}</dd></div>
        <div><dt>Role</dt><dd>{ROLE_LABEL[user.role]}</dd></div>
        {user.email && <div><dt>Email</dt><dd>{user.email}</dd></div>}
        {user.role === "patient" && (
          <div>
            <dt>Mobile number</dt>
            <dd>{user.phone}<span className="block text-small text-muted">Updates also go to this number{user.email ? " and your email" : ""} (simulated).</span></dd>
          </div>
        )}
      </dl>
      </div>
      <div className="side mt-6 grid gap-3">
        <SwitchAccount currentId={user.id} className="btn" />
        {user.role === "doctor" && <Link href="/doctor/profile" className="btn">Your public profile</Link>}
        <Link href="/phone" className="btn">Open on your phone</Link>
        <ResetButton role={user.role} />
        <form action={signOut}><button className="btn btn-danger w-full">Sign out</button></form>
      </div>
      </div>
    </>
  );
}
