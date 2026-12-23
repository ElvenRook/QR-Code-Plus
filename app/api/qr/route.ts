import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { createClient } from "@/lib/supabase-server";
import { validateDestinationUrl, validateName, validateSlug } from "@/lib/validation";
import { validateQrDesign } from "@/lib/color";
import { FixedWindowLimiter } from "@/lib/rate-limit";
import { retrySeconds } from "@/lib/format";
import type { QrCodeRecord } from "@/lib/types";

/** Per-user creation limit (in-memory; front with a WAF for multi-instance deployments). */
const createLimiter = new FixedWindowLimiter(20, 60_000);
const MAX_CODES_PER_ACCOUNT = 250;
const MAX_BODY_BYTES = 8_192;
const QR_FIELDS = "id,name,slug,destination_url,fg_color,bg_color,is_active,created_at,updated_at" as const;

function jsonError(message: string, status: number, headers?: Record<string, string>) {
  return NextResponse.json({ error: message }, { status, headers });
}

export async function POST(request: Request) {
  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    console.error("QR create: Supabase client unavailable", error);
    return jsonError("QR Studio isn't configured correctly. Please try again later.", 500);
  }

  let user;
  try {
    const result = await supabase.auth.getUser();
    if (result.error || !result.data.user) {
      return jsonError("Your session has expired. Sign in again to continue.", 401);
    }
    user = result.data.user;
  } catch (error) {
    console.error("QR create: auth check failed", error);
    return jsonError("We couldn't verify your session. Please try again.", 500);
  }

  const limit = createLimiter.consume(user.id);
  if (!limit.allowed) {
    return jsonError("You're creating QR codes very quickly. Try again in a moment.", 429, {
      "Retry-After": String(retrySeconds(limit.retryAfterMs)),
    });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonError("Expected a JSON request.", 415);
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return jsonError("We couldn't read that request. Please try again.", 400);
  }
  if (raw.length > MAX_BODY_BYTES) return jsonError("That request is too large.", 413);

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return jsonError("Invalid request.", 400);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return jsonError("Invalid request.", 400);
  }
  const body = parsed as Record<string, unknown>;

  const name = validateName(body.name);
  if (!name.ok) return jsonError(name.error, 400);

  const destination = validateDestinationUrl(body.destination_url);
  if (!destination.ok) return jsonError(destination.error, 400);

  const design = validateQrDesign(
    body.fg_color === undefined ? "#000000" : body.fg_color,
    body.bg_color === undefined ? "#ffffff" : body.bg_color,
  );
  if (!design.ok) return jsonError(design.error, 400);

  const { count, error: countError } = await supabase
    .from("qr_codes")
    .select("id", { count: "exact", head: true });
  if (countError) {
    console.error("QR create: count failed", countError.code, countError.message);
    return jsonError("We couldn't save your QR code right now. Please try again.", 500);
  }
  if ((count ?? 0) >= MAX_CODES_PER_ACCOUNT) {
    return jsonError(
      `You've reached the limit of ${MAX_CODES_PER_ACCOUNT} QR codes on this account. Delete one to make room.`,
      403,
    );
  }

  // The client may suggest a slug so the live preview matches the saved code.
  // It is validated strictly, and collisions fall back to fresh random slugs.
  const requestedSlug = validateSlug(body.slug);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = attempt === 0 && requestedSlug ? requestedSlug : nanoid(6);
    const { data, error } = await supabase
      .from("qr_codes")
      .insert({
        user_id: user.id,
        slug,
        name: name.value,
        destination_url: destination.value,
        fg_color: design.design.fg,
        bg_color: design.design.bg,
      })
      .select(QR_FIELDS)
      .single();

    if (!error && data) {
      const qr: QrCodeRecord = { ...data, scan_count: 0, last_scan_at: null };
      return NextResponse.json({ qr }, { status: 201 });
    }

    if (error?.code !== "23505") {
      console.error("QR create: insert failed", error?.code, error?.message);
      return jsonError("We couldn't save your QR code right now. Please try again.", 500);
    }
    // 23505 = unique violation on slug — try another one.
  }

  return jsonError("We couldn't generate a unique link. Please try again.", 500);
}
