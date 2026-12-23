import { createHash } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase-server";
import { validateDestinationUrl, validateSlug } from "@/lib/validation";
import { deviceType, isLikelyBot } from "@/lib/device";
import { clientIpFromHeaders, countryFromHeaders, normaliseReferrer } from "@/lib/scan";
import { FixedWindowLimiter, RecentKeySet } from "@/lib/rate-limit";
import { normaliseOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Public redirect engine: CREATE → PRINT → UPDATE → MEASURE.
 *
 * 1. Look up the QR code by slug (server-side service role; nothing private is returned).
 * 2. Check it exists and is active. 3. Validate the stored destination again.
 * 4. Queue a privacy-conscious scan record (no raw IP, no bots, deduped).
 * 5. Redirect with HTTP 302 and forbid all caching.
 */
const SESSION_FRESHNESS_SECONDS = 12;
const NO_STORE = "no-store, no-cache, must-revalidate, max-age=0";

const scanLimiter = new FixedWindowLimiter(90, 60_000, 20_000);
const recentScans = new RecentKeySet(SESSION_FRESHNESS_SECONDS * 1000, 20_000);

function appOrigin(request: NextRequest): string {
  return normaliseOrigin(process.env.NEXT_PUBLIC_APP_URL) ?? request.nextUrl.origin;
}

function unavailable(request: NextRequest): NextResponse {
  const response = NextResponse.redirect(new URL("/unavailable", appOrigin(request)), {
    status: 302,
  });
  response.headers.set("Cache-Control", NO_STORE);
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!validateSlug(slug)) return unavailable(request);

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("Redirect: admin client unavailable", error);
    return unavailable(request);
  }

  let qr: { id: string; destination_url: string; is_active: boolean } | null = null;
  try {
    const { data, error } = await admin
      .from("qr_codes")
      .select("id, destination_url, is_active")
      .eq("slug", slug)
      .maybeSingle<{ id: string; destination_url: string; is_active: boolean }>();
    if (error) {
      console.error("Redirect: lookup failed", error.code, error.message);
      return unavailable(request);
    }
    qr = data;
  } catch (error) {
    console.error("Redirect: lookup threw", error instanceof Error ? error.message : "unknown");
    return unavailable(request);
  }

  if (!qr || !qr.is_active) return unavailable(request);

  // Re-validate at redirect time: legacy or tampered rows must never become an open redirect.
  const destination = validateDestinationUrl(qr.destination_url);
  if (!destination.ok) {
    console.error("Redirect: stored destination rejected for QR", qr.id);
    return unavailable(request);
  }

  const userAgent = request.headers.get("user-agent") ?? "";

  if (!isLikelyBot(userAgent)) {
    const ip = clientIpFromHeaders(request.headers);
    // One-way, in-memory visitor hash. The raw IP is never stored, logged or sent anywhere.
    const visitorHash = createHash("sha256")
      .update(`${ip}|${userAgent}|${slug}`)
      .digest("hex")
      .slice(0, 24);

    const withinRate = scanLimiter.consume(visitorHash).allowed;
    const duplicate = recentScans.hasRecently(`${visitorHash}|${slug}`);

    if (withinRate && !duplicate) {
      const qrCodeId = qr.id;
      const device = deviceType(userAgent);
      const country = countryFromHeaders(request.headers);
      const referrer = normaliseReferrer(request.headers.get("referer"));

      // Record after the response is sent so the visitor is redirected immediately.
      after(async () => {
        try {
          const { error } = await admin.from("scans").insert({
            qr_code_id: qrCodeId,
            device_type: device,
            country,
            referrer,
          });
          if (error) console.error("Redirect: scan insert failed", error.code);
        } catch (error) {
          console.error(
            "Redirect: scan insert threw",
            error instanceof Error ? error.message : "unknown",
          );
        }
      });
    }
  }

  const response = NextResponse.redirect(destination.value, { status: 302 });
  response.headers.set("Cache-Control", NO_STORE);
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
