export function Avatar({ name, large }: { name: string; large?: boolean }) {
  const letters = name.replace("Dr. ", "").split(" ").map((w) => w[0]).slice(0, 2).join("");
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-sky-tint font-extrabold text-primary ${large ? "size-16 text-lead" : "size-12 text-body"}`}>
      {letters}
    </span>
  );
}
