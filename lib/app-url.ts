import "server-only";
import { headers } from "next/headers";
import { normaliseOrigin } from "@/lib/url";

/**
 * The public origin encoded into dynamic QR codes.
 *
 * Order of preference:
 *  1. NEXT_PUBLIC_APP_URL (set this in production — printed codes depend on it)
 *  2. The incoming request's forwarded host (useful for previews/local dev)
 */
export async function getAppOrigin(): Promise<string> {
  const configured = normaliseOrigin(process.env.NEXT_PUBLIC_APP_URL);
  if (configured) return configured;

  try {
    const headerList = await headers();
    const host =
      headerList.get("x-forwarded-host")?.split(",")[0]?.trim() || headerList.get("host");
    const proto =
      headerList.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (process.env.NODE_ENV === "production" ? "https" : "http");
    const inferred = normaliseOrigin(host ? `${proto}://${host}` : null);
    if (inferred && inferred !== "null") return inferred;
  } catch {
    // headers() is unavailable outside a request; fall through to localhost.
  }

  return "http://localhost:3000";
}
