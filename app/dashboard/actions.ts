"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase-server";
import { isUuid, sanitiseTimezone, validateDestinationUrl, validateName } from "@/lib/validation";
import { validateQrDesign } from "@/lib/color";
import type {
  ActionErrorCode,
  ActionResult,
  QrAnalytics,
  QrCodeFields,
  UpdateQrInput,
} from "@/lib/types";

const UNAUTHORIZED = "Your session has expired. Sign in again to continue.";
const NOT_FOUND = "That QR code couldn't be found. It may have been deleted.";
const GENERIC = "Something went wrong on our side. Please try again.";
const QR_FIELDS = "id,name,slug,destination_url,fg_color,bg_color,is_active,created_at,updated_at";

function fail(code: ActionErrorCode, error: string): { ok: false; error: string; code: ActionErrorCode } {
  return { ok: false, error, code };
}

/**
 * Every mutation creates a user-scoped client (anon key + cookies) so RLS is
 * always enforced, and also filters by user_id as a second layer of defence.
 */
async function getAuthenticatedContext() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return { supabase, user: data.user };
  } catch (error) {
    console.error("Auth context failed", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

function normaliseAnalytics(raw: unknown): QrAnalytics | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;
  const devices = Array.isArray(value.devices) ? value.devices : [];
  const countries = Array.isArray(value.countries) ? value.countries : [];
  const daily = Array.isArray(value.daily) ? value.daily : [];

  return {
    totalScans: Number(value.totalScans) || 0,
    scansToday: Number(value.scansToday) || 0,
    scansThisWeek: Number(value.scansThisWeek) || 0,
    lastScanAt: typeof value.lastScanAt === "string" ? value.lastScanAt : null,
    devices: devices.map((item) => {
      const row = item as Record<string, unknown>;
      return { device: String(row.device ?? "Unknown"), count: Number(row.count) || 0 };
    }),
    countries: countries.map((item) => {
      const row = item as Record<string, unknown>;
      return { country: String(row.country ?? "Unknown"), count: Number(row.count) || 0 };
    }),
    daily: daily.map((item) => {
      const row = item as Record<string, unknown>;
      return { date: String(row.date ?? ""), count: Number(row.count) || 0 };
    }),
    timezone: typeof value.timezone === "string" ? value.timezone : "UTC",
    today: typeof value.today === "string" ? value.today : "",
  };
}

/** Updates the name, destination and design of a QR code owned by the current user. */
export async function updateQr(input: UpdateQrInput): Promise<ActionResult<QrCodeFields>> {
  const context = await getAuthenticatedContext();
  if (!context) return fail("unauthorized", UNAUTHORIZED);

  if (typeof input !== "object" || input === null) return fail("validation", "Invalid request.");
  if (!isUuid(input.id)) return fail("validation", "Invalid QR code.");

  const name = validateName(input.name);
  if (!name.ok) return fail("validation", name.error);

  const destination = validateDestinationUrl(input.destinationUrl);
  if (!destination.ok) return fail("validation", destination.error);

  const design = validateQrDesign(input.fgColor, input.bgColor);
  if (!design.ok) return fail("validation", design.error);

  try {
    const { data, error } = await context.supabase
      .from("qr_codes")
      .update({
        name: name.value,
        destination_url: destination.value,
        fg_color: design.design.fg,
        bg_color: design.design.bg,
      })
      .eq("id", input.id)
      .eq("user_id", context.user.id)
      .select(QR_FIELDS)
      .maybeSingle();

    if (error) {
      console.error("updateQr failed", error.code, error.message);
      return fail("server", GENERIC);
    }
    if (!data) return fail("not_found", NOT_FOUND);

    revalidatePath("/dashboard");
    return { ok: true, data: data as QrCodeFields };
  } catch (error) {
    console.error("updateQr threw", error instanceof Error ? error.message : "unknown");
    return fail("server", GENERIC);
  }
}

/** Pauses or resumes a QR code. Paused codes redirect to the unavailable page. */
export async function setQrActive(
  id: unknown,
  active: unknown,
): Promise<ActionResult<{ id: string; is_active: boolean }>> {
  const context = await getAuthenticatedContext();
  if (!context) return fail("unauthorized", UNAUTHORIZED);
  if (!isUuid(id)) return fail("validation", "Invalid QR code.");
  if (typeof active !== "boolean") return fail("validation", "Invalid status.");

  try {
    const { data, error } = await context.supabase
      .from("qr_codes")
      .update({ is_active: active })
      .eq("id", id)
      .eq("user_id", context.user.id)
      .select("id,is_active")
      .maybeSingle();

    if (error) {
      console.error("setQrActive failed", error.code, error.message);
      return fail("server", GENERIC);
    }
    if (!data) return fail("not_found", NOT_FOUND);

    revalidatePath("/dashboard");
    return { ok: true, data: { id: data.id as string, is_active: Boolean(data.is_active) } };
  } catch (error) {
    console.error("setQrActive threw", error instanceof Error ? error.message : "unknown");
    return fail("server", GENERIC);
  }
}

/** Permanently deletes a QR code and (via cascade) its scans. */
export async function deleteQr(id: unknown): Promise<ActionResult<{ id: string }>> {
  const context = await getAuthenticatedContext();
  if (!context) return fail("unauthorized", UNAUTHORIZED);
  if (!isUuid(id)) return fail("validation", "Invalid QR code.");

  try {
    const { data, error } = await context.supabase
      .from("qr_codes")
      .delete()
      .eq("id", id)
      .eq("user_id", context.user.id)
      .select("id");

    if (error) {
      console.error("deleteQr failed", error.code, error.message);
      return fail("server", GENERIC);
    }
    if (!data || data.length === 0) return fail("not_found", NOT_FOUND);

    revalidatePath("/dashboard");
    return { ok: true, data: { id } };
  } catch (error) {
    console.error("deleteQr threw", error instanceof Error ? error.message : "unknown");
    return fail("server", GENERIC);
  }
}

/** Loads analytics for one QR code, aggregated in the database. */
export async function getQrAnalytics(
  id: unknown,
  timezone: unknown,
): Promise<ActionResult<QrAnalytics>> {
  const context = await getAuthenticatedContext();
  if (!context) return fail("unauthorized", UNAUTHORIZED);
  if (!isUuid(id)) return fail("validation", "Invalid QR code.");

  try {
    const { data, error } = await context.supabase.rpc("get_qr_analytics", {
      p_qr_code_id: id,
      p_tz: sanitiseTimezone(timezone),
    });

    if (error) {
      console.error("getQrAnalytics failed", error.code, error.message);
      return fail("server", "We couldn't load analytics right now. Please try again.");
    }
    if (data === null || data === undefined) return fail("not_found", NOT_FOUND);

    const analytics = normaliseAnalytics(data);
    if (!analytics) return fail("server", GENERIC);
    return { ok: true, data: analytics };
  } catch (error) {
    console.error("getQrAnalytics threw", error instanceof Error ? error.message : "unknown");
    return fail("server", "We couldn't load analytics right now. Please try again.");
  }
}

/** Signs the user out on the server and returns them to the sign-in page. */
export async function signOut(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch (error) {
    console.error("signOut failed", error instanceof Error ? error.message : "unknown");
  }
  redirect("/login");
}
