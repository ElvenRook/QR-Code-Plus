/**
 * URL helpers shared by server and client code.
 * No browser- or server-only APIs in this file.
 */

/**
 * Returns a safe, same-origin path for post-auth redirects.
 * Rejects absolute URLs, protocol-relative URLs and anything containing
 * backslashes or control characters.
 */
export function safeRedirectPath(input: unknown, fallback = "/dashboard"): string {
  if (typeof input !== "string") return fallback;
  const value = input.trim();
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;
  return value;
}

/** Validates and normalises an origin such as https://qrstudio.app. */
export function normaliseOrigin(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Public redirect URL that gets encoded into a dynamic QR code. */
export function buildPublicQrUrl(origin: string, slug: string): string {
  return `${origin.replace(/\/+$/, "")}/r/${slug}`;
}

/** Shows a readable host + path for a destination URL, or the raw value if unparseable. */
export function displayUrl(value: string): string {
  try {
    const url = new URL(value);
    const path = url.pathname === "/" ? "" : url.pathname;
    return `${url.hostname.replace(/^www\./, "")}${path}${url.search}`;
  } catch {
    return value;
  }
}
