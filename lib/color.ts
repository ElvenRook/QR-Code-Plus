/**
 * Colour and QR scannability helpers.
 *
 * QR codes need dark modules on a light background with a clear luminance gap.
 * We block anything below MIN_QR_CONTRAST and warn below RECOMMENDED_QR_CONTRAST
 * or when the code is inverted (light modules on a dark background).
 */

export const MIN_QR_CONTRAST = 3;
export const RECOMMENDED_QR_CONTRAST = 4.5;
export const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/;

export interface QrDesign {
  fg: string;
  bg: string;
}

/** Default look: warm ink on white (the Classic preset). */
export const DEFAULT_DESIGN: QrDesign = { fg: "#1c1917", bg: "#ffffff" };

export interface QrPreset extends QrDesign {
  id: string;
  name: string;
}

export const QR_PRESETS: readonly QrPreset[] = [
  { id: "classic", name: "Classic", fg: "#1c1917", bg: "#ffffff" },
  { id: "midnight", name: "Midnight", fg: "#ffffff", bg: "#0b1220" },
  { id: "soft", name: "Soft", fg: "#43392f", bg: "#f4ecdf" },
  { id: "high-contrast", name: "High contrast", fg: "#000000", bg: "#ffffff" },
] as const;

export function normaliseHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : null;
}

function linearChannel(hex: string, index: number): number {
  const start = 1 + index * 2;
  const srgb = parseInt(hex.slice(start, start + 2), 16) / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const colour = normaliseHexColor(hex);
  if (!colour) throw new Error("Invalid hex colour");
  return (
    0.2126 * linearChannel(colour, 0) +
    0.7152 * linearChannel(colour, 1) +
    0.0722 * linearChannel(colour, 2)
  );
}

/** WCAG contrast ratio between two colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

export function formatContrast(ratio: number): string {
  return `${ratio >= 9.95 ? ratio.toFixed(0) : ratio.toFixed(1)}:1`;
}

export type DesignLevel = "good" | "warning" | "error";

export interface QrDesignAssessment {
  ratio: number;
  level: DesignLevel;
  errors: string[];
  warnings: string[];
}

export function assessQrDesign(fgInput: unknown, bgInput: unknown): QrDesignAssessment {
  const fg = normaliseHexColor(fgInput);
  const bg = normaliseHexColor(bgInput);
  if (!fg || !bg) {
    return {
      ratio: 0,
      level: "error",
      errors: ["Colours must be six-digit hex values such as #000000."],
      warnings: [],
    };
  }

  const ratio = contrastRatio(fg, bg);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (ratio < MIN_QR_CONTRAST) {
    errors.push(
      `Contrast is only ${formatContrast(ratio)}. QR codes need at least ${MIN_QR_CONTRAST}:1 between the pattern and background to scan reliably.`,
    );
  } else if (ratio < RECOMMENDED_QR_CONTRAST) {
    warnings.push(
      `Contrast is ${formatContrast(ratio)}. It may scan, but ${RECOMMENDED_QR_CONTRAST}:1 or more is safer for print.`,
    );
  }

  if (relativeLuminance(fg) > relativeLuminance(bg)) {
    warnings.push(
      "Light pattern on a dark background looks striking, but some older scanners can't read inverted QR codes. Test it with a phone before printing.",
    );
  }

  return {
    ratio,
    level: errors.length > 0 ? "error" : warnings.length > 0 ? "warning" : "good",
    errors,
    warnings,
  };
}

/** Server-side gate for saved designs. Returns normalised colours or an error message. */
export function validateQrDesign(
  fgInput: unknown,
  bgInput: unknown,
): { ok: true; design: QrDesign; assessment: QrDesignAssessment } | { ok: false; error: string } {
  const fg = normaliseHexColor(fgInput);
  const bg = normaliseHexColor(bgInput);
  if (!fg || !bg) {
    return { ok: false, error: "Colours must be six-digit hex values such as #000000." };
  }
  const assessment = assessQrDesign(fg, bg);
  if (assessment.level === "error") {
    return { ok: false, error: assessment.errors[0] ?? "These colours are too similar for a reliable QR code." };
  }
  return { ok: true, design: { fg, bg }, assessment };
}

export function activePresetId(design: QrDesign): string | null {
  const fg = design.fg.toLowerCase();
  const bg = design.bg.toLowerCase();
  const match = QR_PRESETS.find((preset) => preset.fg === fg && preset.bg === bg);
  return match ? match.id : null;
}
