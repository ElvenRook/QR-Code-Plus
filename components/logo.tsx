import Link from "next/link";

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <rect width="32" height="32" rx="8" fill="#161713" />
      <rect x="7" y="7" width="7.5" height="7.5" rx="1.6" fill="#ffffff" />
      <rect x="17.5" y="7" width="7.5" height="7.5" rx="1.6" fill="#ffffff" />
      <rect x="7" y="17.5" width="7.5" height="7.5" rx="1.6" fill="#ffffff" />
      <rect x="9.4" y="9.4" width="2.7" height="2.7" rx="0.5" fill="#161713" />
      <rect x="19.9" y="9.4" width="2.7" height="2.7" rx="0.5" fill="#161713" />
      <rect x="9.4" y="19.9" width="2.7" height="2.7" rx="0.5" fill="#161713" />
      <rect x="18.5" y="18.5" width="5.5" height="5.5" rx="1.4" fill="#ff9a6b" />
    </svg>
  );
}

export function Logo({
  href = "/",
  tone = "dark",
  showWordmark = true,
}: {
  href?: string;
  tone?: "dark" | "light";
  showWordmark?: boolean;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 rounded-lg"
      aria-label="QR Studio — home"
    >
      <LogoMark className="h-8 w-8 shrink-0" />
      {showWordmark ? (
        <span
          className={`text-[17px] font-semibold leading-none tracking-tight ${
            tone === "light" ? "text-paper" : "text-ink"
          }`}
        >
          QR Studio<span className={tone === "light" ? "text-accent-bright" : "text-accent"}>.</span>
        </span>
      ) : null}
    </Link>
  );
}
