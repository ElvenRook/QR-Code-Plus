/** Shared class strings so form controls stay consistent across the app. */

export const inputClass =
  "block h-11 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-base text-ink placeholder:text-muted transition-colors hover:border-ink/60 focus:border-ink aria-[invalid=true]:border-danger";

export const labelClass = "block text-sm font-medium text-ink";

// accent-strong keeps 12px eyebrow text above 4.5:1 on every paper tint,
// including the darker pricing band (plain accent drops to 4.35:1 there).
export const eyebrowClass =
  "text-xs font-semibold uppercase tracking-[0.18em] text-accent-strong";
