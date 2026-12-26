/** The Doc-Ko mark: a stethoscope. Also saved as app/icon.svg for the browser tab. */
export function Logo({ className = "size-9" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`shrink-0 ${className}`}>
      <rect width="64" height="64" rx="18" fill="var(--color-primary)" />
      <path d="M18 14v13a12 12 0 0 0 24 0V14M30 39v3a10 10 0 0 0 20 0v-6" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="50" cy="31" r="7" fill="var(--color-sun)" />
      <circle cx="18" cy="13" r="3.5" fill="#fff" />
      <circle cx="42" cy="13" r="3.5" fill="#fff" />
    </svg>
  );
}
