import Form from "next/form";
import Link from "next/link";
import { CalendarArt, CareArt, Glyph, SPECIALTY_GLYPH } from "@/components/art";
import { AppointmentCard, Chip, Empty } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { day, greeting } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import { BLOCKER_LABEL, statusOf } from "@/lib/rules";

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
      sub: day(a.startsAt), status: statusOf({ appointment: a }),
    })),
  ];

  return (
    // Wide screens: finding a doctor on the left, your appointments on the right.
    <div className="page-wide xl:grid xl:grid-cols-[minmax(0,1fr)_23rem] xl:items-start xl:gap-10">
      <div>
      <header className="relative">
        <CareArt className="absolute -right-2 -top-3 w-28 sm:w-36" />
        <p className="text-lead text-muted">{greeting(world.now)}, {user.name.split(" ")[0]}</p>
        <h1 className="mt-1 max-w-[11ch]">
          Take care of your <span className="text-primary">health.</span>
        </h1>
      </header>

      <Form action="/patient/find" role="search" className="relative mt-6 flex gap-2">
        <label className="sr-only" htmlFor="q">Search doctors or specialties</label>
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"><Glyph name="search" /></span>
        <input id="q" name="q" type="search" maxLength={60} placeholder="Doctor, specialty, hospital" className="field !rounded-full !pl-12 shadow-sm" />
        <Link href="/patient/find?filters=1" className="btn !min-h-0 aspect-square !rounded-full !px-0 text-primary" style={{ width: "3.4rem" }} aria-label="Search filters">
          <Glyph name="filter" />
        </Link>
      </Form>

      <section className="hero mt-6">
        <CalendarArt className="absolute -bottom-1 right-0 w-32 sm:w-40" />
        <h2>Book appointment</h2>
        <p className="mt-1 max-w-[18ch] text-small">Pick a doctor and a time that suit you.</p>
        <Link href="/patient/find" className="btn btn-small mt-4 !border-white !text-primary">
          Book now <Glyph name="arrow" className="size-4" />
        </Link>
      </section>

      {toBook.length > 0 && (
        <section className="mt-9">
          <h2>Referrals to book</h2>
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
                  {r.outsideAt && <span className="chip mt-2">Outside doctor</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-9">
        <div className="flex items-baseline justify-between gap-3">
          <h2>Specialties</h2>
          <Link href="/patient/find" className="text-small font-bold text-primary">View all</Link>
        </div>
        <ul className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
          {Object.entries(SPECIALTY_GLYPH).map(([specialty, glyph]) => (
            <li key={specialty}>
              <Link href={`/patient/find?specialty=${encodeURIComponent(specialty)}`} className="tile">
                <span className="grid size-11 place-items-center rounded-full bg-sky-tint text-primary">
                  <Glyph name={glyph} className="size-6" />
                </span>
                {specialty}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      </div>

      <div className="mt-9 xl:mt-0">
      <section>
        <h2>Upcoming appointments</h2>
        <ul className="mt-4 grid gap-4">
          {upcoming.map((a) => {
            const referral = world.referrals.find((r) => r.id === a.referralId);
            return (
              <li key={a.id}>
                <AppointmentCard
                  href={referral ? `/patient/${referral.id}` : `/patient/visits/${a.id}`}
                  name={world.doctor(a.doctorId)!.name}
                  sub={world.doctor(a.doctorId)!.specialty}
                  startsAt={a.startsAt}
                  isOnline={a.isOnline}
                  status={statusOf({ appointment: a })}
                />
              </li>
            );
          })}
        </ul>
        {!upcoming.length && <div className="mt-4"><Empty>No appointments booked yet.</Empty></div>}
      </section>

      {earlier.length > 0 && (
        <section className="mt-9">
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
      </div>
    </div>
  );
}
