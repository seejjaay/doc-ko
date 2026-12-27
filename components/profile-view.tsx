import { km, peso, when } from "@/lib/format";
import { Avatar } from "./ui";
import { scheduleSummary } from "@/lib/rules";
import type { Doctor, Profile, Slot } from "@/lib/types";

/** What a patient sees. The doctor's own preview renders this same component. */
export function ProfileView({ doctor, profile, open }: { doctor: Doctor; profile: Profile | undefined; open: Slot[] }) {
  const shown = profile?.isPublic ? profile : null;
  const focus = shown?.focus.split(",").map((f) => f.trim()).filter(Boolean) ?? [];
  return (
    <div className="@container">
    <div className="grid gap-5 @3xl:grid-cols-2 @3xl:items-start">
      <section className="card">
        <div className="flex items-center gap-4">
          <Avatar name={doctor.name} large />
          <div>
            <h2>{doctor.name}</h2>
            <p className="text-muted">{doctor.specialty}</p>
          </div>
        </div>
        {!shown && <p className="mt-4">This doctor hasn&apos;t shared a profile. You can still book a visit.</p>}
        {shown?.about && <p className="mt-4 whitespace-pre-line">{shown.about}</p>}
        {focus.length > 0 && (
          <>
            <h3 className="mt-5">Sees patients for</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {focus.map((f) => <li key={f} className="chip">{f}</li>)}
            </ul>
          </>
        )}
      </section>

      <dl className="card rows">
        <div><dt>Estimated fee</dt><dd className="font-extrabold">{peso(doctor.feePhp)}</dd></div>
        <div><dt>Location</dt><dd>{doctor.hospital}<span className="block text-small text-muted">{doctor.area}, {km(doctor.distanceKm)} away</span></dd></div>
        {shown && shown.years > 0 && <div><dt>In practice</dt><dd>{shown.years} years</dd></div>}
        {shown?.languages && <div><dt>Languages</dt><dd>{shown.languages}</dd></div>}
        <div>
          <dt>Usually open</dt>
          <dd>{scheduleSummary(open)}{open[0] && <span className="block text-small text-muted">Next: {when(open[0].startsAt)}</span>}</dd>
        </div>
      </dl>
    </div>
    </div>
  );
}
