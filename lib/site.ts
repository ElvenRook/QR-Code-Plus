import { normaliseOrigin } from "@/lib/url";

/** Shared site-wide constants used by metadata, robots.txt, sitemap and JSON-LD. */

export const SITE_NAME = "QR Studio";
/** BCP 47 language tag, used for <html lang> and schema.org inLanguage. */
export const SITE_LOCALE = "en-GB";
/** Open Graph uses language_TERRITORY with an underscore. */
export const SITE_OG_LOCALE = "en_GB";
export const SITE_TAGLINE = "Print once. Change anything. Measure every scan.";
export const SITE_SHORT_DESCRIPTION =
  "Dynamic QR codes you can update after printing, with privacy-friendly scan analytics.";
export const SITE_DESCRIPTION =
  "Create dynamic QR codes you never have to reprint. Change the destination anytime and see every scan — without storing personal data.";

/**
 * Public origin of the app. Prefers NEXT_PUBLIC_APP_URL (set this to the real
 * HTTPS domain in production); falls back to localhost for local builds.
 *
 * NEXT_PUBLIC_* variables are inlined by Next.js at build time, so this value
 * must be set in the hosting environment before running `npm run build`.
 * Metadata, canonical links, Open Graph URLs, robots.txt and sitemap.xml all
 * derive from it.
 */
export function getSiteUrl(): string {
  return normaliseOrigin(process.env.NEXT_PUBLIC_APP_URL) ?? "http://localhost:3000";
}
