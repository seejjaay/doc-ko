import Link from "next/link";
import { SHARE_FIELDS } from "@/lib/rules";
import type { Appointment, Doctor } from "@/lib/types";
import { Avatar, visitTime } from "./ui";
import { CancelVisit } from "./visit-actions";

/** The patient's view of a booked visit, with what they shared and what they can still change. */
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
          <dd>{visitTime(visit.startsAt, visit.isOnline)}{visit.isOnline ? "" : `, ${doctor.area}`}</dd>
        </div>
        <div>
          <dt>You shared</dt>
          <dd>
            {visit.approvedFields.length
              ? SHARE_FIELDS.filter((f) => visit.approvedFields.includes(f.id)).map((f) => f.label.toLowerCase()).join(", ")
              : "No health details"}
          </dd>
        </div>
      </dl>
      {!visit.seenAt && (
        <>
          {!visit.confirmedAt && (
            <p className="mt-5 rounded-xl bg-butter-tint p-3 text-small">Waiting for {doctor.name} to confirm.</p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/patient/visits/${visit.id}/reschedule`} className="btn flex-1">Change time</Link>
            <CancelVisit appointmentId={visit.id} doctor={doctor.name} byPatient />
          </div>
        </>
      )}
    </section>
  );
}
