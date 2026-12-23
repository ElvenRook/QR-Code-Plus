/**
 * Helpers for the public redirect engine. Pure functions so they can be unit tested.
 * No raw IP address is ever persisted — callers hash it in memory before use.
 */

/** Reads a two-letter country code from trusted edge headers only. */
export function countryFromHeaders(headers: Headers): string {
  const candidates = [headers.get("x-vercel-ip-country"), headers.get("cf-ipcountry")];
  for (const raw of candidates) {
    const code = raw?.trim().toUpperCase();
    if (code && /^[A-Z]{2}$/.test(code) && code !== "XX" && code !== "T1") return code;
  }
  return "Unknown";
}

/** Best-effort client IP from proxy headers. Used transiently for hashing / rate limiting only. */
export function clientIpFromHeaders(headers: Headers): string {
  const candidates = [
    headers.get("cf-connecting-ip"),
    headers.get("x-vercel-forwarded-for"),
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for")?.split(",")[0],
  ];
  for (const raw of candidates) {
    const ip = raw?.trim();
    if (ip) return ip.slice(0, 64);
  }
  return "";
}

/** Stores only well-formed http(s) referrers, truncated to fit the column. */
export function normaliseReferrer(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString().slice(0, 500);
  } catch {
    return null;
  }
}

/** Device + country headers for one scan. Kept separate for easy testing. */
export function scanMetadata(headers: Headers) {
  return {
    country: countryFromHeaders(headers),
    userAgent: headers.get("user-agent") ?? "",
    referrer: normaliseReferrer(headers.get("referer")),
  };
}
