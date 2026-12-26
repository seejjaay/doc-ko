const TZ = "Asia/Manila";

export const peso = (amount: number) => `₱${amount.toLocaleString("en-US")}`;

export const when = (iso: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }).format(new Date(iso));

export const day = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric" }).format(new Date(iso));

export const km = (distance: number) => `${distance} km`;
