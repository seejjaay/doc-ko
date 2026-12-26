import Link from "next/link";
import { Chip, Empty, PageHead, visitTime } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { day } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { BLOCKER_LABEL, isOutside, statusOf } from "@/lib/rules";

export const metadata = { title: "Home" };

export default async function PatientHome() {
  const { user, demo } = await requireUser("patient");
  const world = await loadDemo(demo, user);
  const toBook = world.referrals.filter((r) => statusOf(r) === "to_book");
  const upcoming = world.appointments.filter((a) => !a.seenAt).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const earlier = [
    ...world.referrals.filter((r) => ["seen", "note_returned"].includes(statusOf(r))).map((r) => ({
      key: r.id, href: `/patient/${r.id}`, title: r.specialty, sub: `Referred ${day(r.createdAt)}`, status: statusOf(r),
    })),
    ...world.appointments.filter((a) => a.seenAt && !a.referralId).map((a) => ({
      key: a.id, href: `/patient/visits/${a.id}`, title: world.doctor(a.doctorId)!.name,
      sub: visitTime(a.startsAt, a.isOnline), status: statusOf({ appointment: a, links: [] }),
    })),
  ];

  return (
    <>
      <PageHead title={`Hi, ${user.name.split(" ")[0]}`} sub="Your referrals and visits." />

      {toBook.length > 0 && (
        <section className="mb-10">
          <h2>To book</h2>
          <ul className="mt-4 grid gap-4">
            {toBook.map((r) => (
              <li key={r.id}>
                <Link href={`/patient/${r.id}`} className="card card-link card-attention">
                  <span className="flex items-start justify-between gap-3">
                    <span className="text-lead font-extrabold">{r.specialty}</span>
                    <Chip status="to_book" />
                  </span>
                  <span className="mt-1 block text-muted">From {world.doctor(r.referrerId)?.name}, {day(r.createdAt)}</span>
                  {r.blocker && <span className="mt-1 block">In the way: {BLOCKER_LABEL[r.blocker.reason]}</span>}
                  {isOutside(r, world.now) && <span className="chip mt-2">Outside doctor</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Upcoming visits</h2>
        <ul className="mt-4 grid gap-4">
          {upcoming.map((a) => {
            const referral = world.referrals.find((r) => r.id === a.referralId);
            return (
              <li key={a.id}>
                <Link href={referral ? `/patient/${referral.id}` : `/patient/visits/${a.id}`} className="card card-link">
                  <span className="flex items-start justify-between gap-3">
                    <span className="text-lead font-extrabold">{referral?.specialty ?? world.doctor(a.doctorId)?.specialty}</span>
                    <Chip status={statusOf({ appointment: a, links: [] })} />
                  </span>
                  <span className="mt-1 block">{world.doctor(a.doctorId)?.name}</span>
                  <span className="block text-muted">{visitTime(a.startsAt, a.isOnline)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {!upcoming.length && <div className="mt-4"><Empty>No visits booked yet.</Empty></div>}
      </section>

      {earlier.length > 0 && (
        <section className="mt-10">
          <h2>Earlier</h2>
          <ul className="mt-4 grid gap-4">
            {earlier.map((e) => (
              <li key={e.key}>
                <Link href={e.href} className="card card-link">
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-extrabold">{e.title}</span>
                    <Chip status={e.status} />
                  </span>
                  <span className="block text-small text-muted">{e.sub}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href="/patient/find" className="btn mt-10 w-full">Book a doctor without a referral</Link>
    </>
  );
}
