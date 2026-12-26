const TZ = "Asia/Manila";

export const peso = (amount: number) => `₱${amount.toLocaleString("en-US")}`;

export const when = (iso: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }).format(new Date(iso));

export const day = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric" }).format(new Date(iso));

export const km = (distance: number) => `${distance} km`;

export const dateShort = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" }).format(new Date(iso));

export const clockTime = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export function greeting(now: Date) {
  const hour = new Date(now.getTime() + 8 * 3_600_000).getUTCHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

/** The calendar day (YYYY-MM-DD) a moment falls on in the Philippines. */
export const dateKey = (iso: string | Date) => new Date(new Date(iso).getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
