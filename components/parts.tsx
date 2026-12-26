import Link from "next/link";
import { km, peso, when } from "@/lib/format";
import { STATUSES, STATUS_LABEL } from "@/lib/rules";
import type { Doctor, Status } from "@/lib/types";

export function Stamp({ status }: { status: Status }) {
  return <span className={`stamp stamp-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function StatusTrack({ status }: { status: Status }) {
  const current = STATUSES.indexOf(status);
  return (
    <ol className="grid grid-cols-4 gap-1 text-center text-small" aria-label="Referral progress">
      {STATUSES.map((step, i) => (
        <li key={step} aria-current={i === current ? "step" : undefined}>
          <span className={`block h-2 rounded-sm border-2 border-ink ${i <= current ? "bg-ink" : "bg-paper"}`} />
          <span className={`mt-1 block ${i === current ? "font-bold" : "text-ink-soft"}`}>{STATUS_LABEL[step]}</span>
        </li>
      ))}
    </ol>
  );
}

export function DoctorFacts({ doctor, recommendedBy }: { doctor: Doctor; recommendedBy?: string }) {
  return (
    <div>
      <h3>{doctor.name}</h3>
      {recommendedBy && <p className="stamp mt-1">Recommended by {recommendedBy}</p>}
      <p className="mt-1">
        <strong>{peso(doctor.feePhp)}</strong> estimated fee
      </p>
      <p className="text-small text-ink-soft">
        {km(doctor.distanceKm)} away in {doctor.area}. {doctor.scheduleSummary}.
      </p>
    </div>
  );
}

export function visitTime(startsAt: string, isOnline: boolean) {
  return `${when(startsAt)}${isOnline ? ", online visit" : ""}`;
}

export function Back({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <p className="mb-3">
      <Link href={href}>{children}</Link>
    </p>
  );
}
