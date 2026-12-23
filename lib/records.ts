import type { QrCodeRecord } from "@/lib/types";

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/**
 * Runtime parser for QR records coming from the API or the database RPC.
 * Keeps the UI resilient: malformed rows are skipped instead of crashing the page.
 */
export function parseQrCodeRecord(value: unknown): QrCodeRecord | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  const id = asString(row.id);
  const name = asString(row.name);
  const slug = asString(row.slug);
  const destination = asString(row.destination_url);
  const fg = asString(row.fg_color);
  const bg = asString(row.bg_color);
  const createdAt = asString(row.created_at);
  const updatedAt = asString(row.updated_at);
  if (!id || !name || !slug || !destination || !fg || !bg || !createdAt || !updatedAt) return null;
  if (typeof row.is_active !== "boolean") return null;

  const lastScan = row.last_scan_at;
  const scanCount = Number(row.scan_count);

  return {
    id,
    name,
    slug,
    destination_url: destination,
    fg_color: fg,
    bg_color: bg,
    is_active: row.is_active,
    created_at: createdAt,
    updated_at: updatedAt,
    scan_count: Number.isFinite(scanCount) && scanCount >= 0 ? Math.floor(scanCount) : 0,
    last_scan_at: typeof lastScan === "string" && lastScan.length > 0 ? lastScan : null,
  };
}
