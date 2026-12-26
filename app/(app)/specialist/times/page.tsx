import { AddTime, RemoveTime } from "@/components/times";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { day, when } from "@/lib/format";
import { loadDemo } from "@/lib/queries";
import type { Slot } from "@/lib/types";

export const metadata = { title: "Open times" };

export default async function OpenTimes() {
  const { user, demo } = await requireUser("specialist");
  const world = await loadDemo(demo, user);
  const mine = world.slots.filter((s) => s.doctorId === user.id && new Date(s.startsAt) > world.now);
  const days = new Map<string, Slot[]>();
  for (const s of mine) days.set(day(s.startsAt), [...(days.get(day(s.startsAt)) ?? []), s]);
  const today = new Date(world.now.getTime() + 8 * 3_600_000).toISOString().slice(0, 10);

  return (
    <>
      <PageHead title="Open times" sub="Patients can book any time listed here." />
      <AddTime today={today} />
      <div className="mt-10 grid gap-6">
        {[...days].map(([label, list]) => (
          <section key={label}>
            <h2>{when(list[0]!.startsAt).split(",")[0]}, {label}</h2>
            <ul className="card rows mt-3">
              {list.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{when(s.startsAt).split(", ").at(-1)}{s.isOnline && ", online"}</span>
                  {world.taken.has(s.id) ? <span className="chip">Booked</span> : <RemoveTime slotId={s.id} label={when(s.startsAt)} />}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!mine.length && <Empty>No open times. Add one above so patients can book you.</Empty>}
      </div>
    </>
  );
}
