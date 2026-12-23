/** Shared domain types used by server code, API routes and client components. */

export type DeviceType = "Mobile" | "Tablet" | "Desktop" | "Unknown";

/** Columns stored on a QR code, without aggregates. */
export interface QrCodeFields {
  id: string;
  name: string;
  slug: string;
  destination_url: string;
  fg_color: string;
  bg_color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** A QR code as shown in the library, including computed scan stats. */
export interface QrCodeRecord extends QrCodeFields {
  scan_count: number;
  last_scan_at: string | null;
}

export interface UpdateQrInput {
  id: string;
  name: string;
  destinationUrl: string;
  fgColor: string;
  bgColor: string;
}

export interface ScanBreakdown {
  device: string;
  count: number;
}

export interface CountryBreakdown {
  country: string;
  count: number;
}

export interface DailyScan {
  /** Local calendar date in the requested timezone, formatted YYYY-MM-DD. */
  date: string;
  count: number;
}

export interface QrAnalytics {
  totalScans: number;
  scansToday: number;
  scansThisWeek: number;
  lastScanAt: string | null;
  devices: ScanBreakdown[];
  countries: CountryBreakdown[];
  daily: DailyScan[];
  timezone: string;
  /** Today's local date (YYYY-MM-DD) in the requested timezone. */
  today: string;
}

export type ActionErrorCode = "unauthorized" | "not_found" | "validation" | "rate_limited" | "server";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code: ActionErrorCode };
