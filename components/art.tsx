// Drawn in code: no photos, so no real face stands in for a made-up doctor.

const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  filter: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  clock: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
  arrow: "M5 12h14M13 6l6 6-6 6",
  family: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 3-6 6-6s6 2 6 6M17 11a2.5 2.5 0 1 0 0-5M17 14c3 0 4 2 4 5",
  heart: "M12 20S4 15 4 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20zM6 12h3l2-3 2 6 2-3h3",
  skin: "M12 3s7 7 7 11a7 7 0 0 1-14 0c0-4 7-11 7-11zM9 14a3 3 0 0 0 3 3",
  bone: "M7 17 17 7M7 17a2.5 2.5 0 1 1-3-1 2.5 2.5 0 1 1 1-3l2 2M17 7a2.5 2.5 0 1 1 3 1 2.5 2.5 0 1 1-1 3l-2-2",
};

export function Glyph({ name, className = "size-5" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

export const SPECIALTY_GLYPH: Record<string, keyof typeof PATHS> = {
  "Family medicine": "family",
  Cardiology: "heart",
  Dermatology: "skin",
  Orthopedics: "bone",
};

/** A stethoscope on a soft circle, for the greeting. */
export function CareArt({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 160" className={className}>
      <circle cx="84" cy="80" r="70" fill="#e8f1ff" />
      <circle cx="128" cy="36" r="10" fill="#ff8f6b" />
      <path d="M46 34c-8 2-12 8-12 18v14c0 20 14 34 30 34s30-14 30-34V52c0-10-4-16-12-18" fill="none" stroke="#1d63d8" strokeWidth="7" strokeLinecap="round" />
      <path d="M64 100v10c0 18 12 28 28 28s28-12 28-30V98" fill="none" stroke="#1d63d8" strokeWidth="7" strokeLinecap="round" />
      <circle cx="120" cy="84" r="17" fill="#1d63d8" />
      <circle cx="120" cy="84" r="7" fill="#fff" />
      <circle cx="46" cy="34" r="6" fill="#0e1f45" />
      <circle cx="82" cy="34" r="6" fill="#0e1f45" />
    </svg>
  );
}

/** The calendar on the booking card. */
export function CalendarArt({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={className}>
      <circle cx="66" cy="72" r="54" fill="#fff" opacity="0.12" />
      <rect x="20" y="24" width="78" height="72" rx="14" fill="#e8f1ff" />
      <rect x="20" y="24" width="78" height="22" rx="11" fill="#a9ccff" />
      <rect x="36" y="14" width="8" height="22" rx="4" fill="#fff" />
      <rect x="74" y="14" width="8" height="22" rx="4" fill="#fff" />
      {[0, 1, 2].flatMap((x) => [0, 1].map((y) => (
        <rect key={`${x}${y}`} x={32 + x * 20} y={55 + y * 18} width="14" height="12" rx="3" fill="#a9ccff" />
      )))}
      <circle cx="94" cy="90" r="20" fill="#ff8f6b" />
      <path d="m85 90 6 6 12-12" fill="none" stroke="#0e1f45" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
