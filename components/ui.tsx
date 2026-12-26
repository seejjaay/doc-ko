import Link from "next/link";
import { Glyph } from "./art";
import { clockTime, dateShort, km, peso, when } from "@/lib/format";
import { STATUSES, STATUS_LABEL } from "@/lib/rules";
import type { Doctor, HistoryEntry, Status } from "@/lib/types";

export function Chip({ status }: { status: Status }) {
  return <span className={`chip chip-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function Progress({ status }: { status: Status }) {
  const current = STATUSES.indexOf(status);
  return (
    <div>
      <ol className="flex gap-1.5" aria-label="Referral progress">
        {STATUSES.map((step, i) => (
          <li key={step} className="flex-1" aria-current={i === current ? "step" : undefined}>
            <span className={`block h-2 rounded-full ${i <= current ? "bg-primary" : "bg-line"}`} />
            <span className="sr-only">{STATUS_LABEL[step]}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-small text-muted">
        Step {current + 1} of {STATUSES.length}: <strong className="text-navy">{STATUS_LABEL[status]}</strong>
      </p>
    </div>
  );
}

export function PageHead({ title, sub, back, status }: {
  title: string;
  sub?: React.ReactNode;
  back?: { href: string; label: string };
  status?: Status;
}) {
  return (
    <header className="mb-7">
      {back && (
        <Link href={back.href} className="mb-3 inline-block text-small font-bold text-primary">
          Back to {back.label}
        </Link>
      )}
      <div className="flex items-start justify-between gap-4">
        <h1>{title}</h1>
        {status && <span className="pt-2"><Chip status={status} /></span>}
      </div>
      {sub && <p className="mt-2 text-muted">{sub}</p>}
    </header>
  );
}

export function DoctorFacts({ doctor, schedule, recommendedBy, profileHref }: {
  doctor: Doctor;
  schedule: string;
  recommendedBy?: string;
  profileHref: string;
}) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <Avatar name={doctor.name} />
        <h3 className="flex-1">{doctor.name}</h3>
        <p className="whitespace-nowrap text-right font-extrabold">
          {peso(doctor.feePhp)}
          <span className="block text-small font-normal text-muted">estimated</span>
        </p>
      </div>
      {recommendedBy && <p className="chip mt-1">Recommended by {recommendedBy}</p>}
      <p className="mt-2 text-small text-muted">{doctor.hospital}</p>
      <p className="text-small text-muted">{km(doctor.distanceKm)} away in {doctor.area}</p>
      <p className="text-small text-muted">{schedule}</p>
      <Link href={profileHref} className="mt-2 inline-block text-small font-bold text-primary underline">
        View profile<span className="sr-only"> of {doctor.name}</span>
      </Link>
    </div>
  );
}

export const visitTime = (startsAt: string, isOnline: boolean) => `${when(startsAt)}${isOnline ? ", online visit" : ""}`;

export function Timeline({ entries }: { entries: HistoryEntry[] }) {
  if (!entries.length) return null;
  return (
    <section className="mt-10">
      <h2>History</h2>
      <ol className="mt-4 border-l-2 border-line pl-5">
        {entries.map((e) => (
          <li key={e.id} className="relative pb-5 last:pb-0">
            <span aria-hidden className="absolute -left-[1.72rem] top-2 size-2.5 rounded-full bg-sky" />
            <p>{e.message}</p>
            <p className="text-small text-muted">{when(e.createdAt)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="card text-center text-muted">{children}</p>;
}

export function Avatar({ name, large }: { name: string; large?: boolean }) {
  const letters = name.replace("Dr. ", "").split(" ").map((w) => w[0]).slice(0, 2).join("");
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-sky-tint font-extrabold text-primary ${large ? "size-16 text-lead" : "size-12 text-body"}`}>
      {letters}
    </span>
  );
}

export function AppointmentCard({ href, name, sub, startsAt, isOnline, status, attention }: {
  href: string;
  name: string;
  sub: string;
  startsAt: string;
  isOnline: boolean;
  status: Status;
  attention?: boolean;
}) {
  return (
    <Link href={href} className={`card card-link flex gap-4 ${attention ? "card-attention" : ""}`}>
      <Avatar name={name} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="font-extrabold">{name}</span>
          <Chip status={status} />
        </span>
        <span className="block text-small text-muted">{sub}</span>
        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-small">
          <span className="flex items-center gap-1.5"><Glyph name="calendar" className="size-4 text-primary" />{dateShort(startsAt)}</span>
          <span className="flex items-center gap-1.5"><Glyph name="clock" className="size-4 text-primary" />{clockTime(startsAt)}{isOnline && ", online"}</span>
        </span>
      </span>
    </Link>
  );
}
