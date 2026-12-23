/** Formatting helpers. Deterministic and free of browser/server-only APIs. */

const numberFormatter = new Intl.NumberFormat("en-GB");

export function formatNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0);
}

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}

export function formatPercent(count: number, total: number): string {
  if (total <= 0) return "0%";
  const pct = (count / total) * 100;
  return `${pct >= 10 ? Math.round(pct) : pct.toFixed(1)}%`;
}

/** Absolute date in UTC so server and client render identically. */
export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Date + time in the viewer's local timezone (only used after client-side data loads). */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Human relative time. `nowMs` is passed in so rendering is deterministic. */
export function formatRelativeTime(iso: string, nowMs: number): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = nowMs - then;
  const abs = Math.abs(diff);
  const future = diff < 0;

  if (abs < 60_000) return "just now";
  const minutes = Math.floor(abs / 60_000);
  if (minutes < 60) return future ? `in ${minutes} min` : `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return future ? `in ${hours} h` : `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return future ? "tomorrow" : "yesterday";
  if (days < 7) return future ? `in ${days} days` : `${days} days ago`;
  return formatShortDate(iso);
}

/** Parses YYYY-MM-DD as a UTC calendar date so timezone never shifts the label. */
export function parseCalendarDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Short day label for the 7-day chart, e.g. "Today" or "Wed 23". */
export function formatDayLabel(isoDate: string, today?: string): string {
  if (today && isoDate === today) return "Today";
  const date = parseCalendarDate(isoDate);
  if (!date) return isoDate;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Three-letter weekday for compact chart axes, e.g. "Wed". */
export function formatWeekdayShort(isoDate: string): string {
  const date = parseCalendarDate(isoDate);
  if (!date) return isoDate;
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(date);
}

/** Full label for screen readers, e.g. "Wednesday 23 December". */
export function formatDayLong(isoDate: string): string {
  const date = parseCalendarDate(isoDate);
  if (!date) return isoDate;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

let regionNames: Intl.DisplayNames | null = null;

/** Turns "GB" into "United Kingdom"; leaves "Unknown" and other values untouched. */
export function countryLabel(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    const label = regionNames.of(code);
    if (!label || label === "Unknown Region") return code;
    return label;
  } catch {
    return code;
  }
}

/** Formats a Retry-After style wait in whole seconds, minimum 1. */
export function retrySeconds(ms: number): number {
  return Math.max(1, Math.ceil(ms / 1000));
}
