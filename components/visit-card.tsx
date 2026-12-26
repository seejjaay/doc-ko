import Link from "next/link";
import { peso } from "@/lib/format";
import type { Appointment, Doctor } from "@/lib/types";
import { Avatar, visitTime } from "./ui";
import { CancelVisit } from "./visit-actions";

/** The patient's view of a booked visit, with what they sent and what they can still change. */
export function VisitCard({ visit, doctor }: { visit: Appointment; doctor: Doctor }) {
  return (
    <section className="card mt-6">
      <h2>Your visit</h2>
      <dl className="rows mt-4">
        <div>
          <dt>Doctor</dt>
          <dd className="mt-1 flex items-center gap-3 font-bold"><Avatar name={doctor.name} />{doctor.name}</dd>
        </div>
        <div>
          <dt>When and where</dt>
          <dd>{visitTime(visit.startsAt, visit.isOnline)}{visit.isOnline ? "" : `, ${doctor.hospital}`}</dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>{visit.payment ? `${peso(visit.payment.amountPhp)} paid online (demo)` : `${peso(doctor.feePhp)} estimated, pay at the clinic`}</dd>
        </div>
        {visit.visitReason && <div><dt>Your note</dt><dd className="whitespace-pre-line">{visit.visitReason}</dd></div>}
      </dl>

      {visit.isOnline && !visit.seenAt && (
        visit.meetingUrl ? (
          <p className="mt-5">
            <a href={visit.meetingUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">Join the online visit</a>
            <span className="mt-2 block text-small text-muted">Opens {new URL(visit.meetingUrl).host}</span>
          </p>
        ) : (
          <p className="mt-5 rounded-xl bg-butter-tint p-3 text-small">{doctor.name} will send the meeting link here.</p>
        )
      )}

      {!visit.seenAt && (
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={`/patient/visits/${visit.id}/reschedule`} className="btn flex-1">Change time</Link>
          <CancelVisit appointmentId={visit.id} doctor={doctor.name} byPatient paid={visit.payment?.amountPhp} />
        </div>
      )}
    </section>
  );
}
