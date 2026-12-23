/**
 * Browser-side QR rendering and download helpers.
 * `qrcode` is imported dynamically so it stays out of the initial page bundle.
 *
 * All downloads use the real QR configuration: error correction Q, a 4-module
 * quiet zone (required for reliable scanning) and the saved foreground/background.
 */
import type { QrDesign } from "@/lib/color";
import { safeFileStem } from "@/lib/validation";

export const QR_ERROR_CORRECTION = "Q" as const;
export const QR_MARGIN_MODULES = 4;
export const PNG_EXPORT_SIZE = 1024;

async function loadQrCode() {
  const mod = await import("qrcode");
  return mod.default;
}

function colourOptions(design: QrDesign) {
  return { dark: design.fg, light: design.bg };
}

/** Vector QR as an SVG string. */
export async function renderQrSvg(value: string, design: QrDesign): Promise<string> {
  const QRCode = await loadQrCode();
  return QRCode.toString(value, {
    type: "svg",
    errorCorrectionLevel: QR_ERROR_CORRECTION,
    margin: QR_MARGIN_MODULES,
    color: colourOptions(design),
  });
}

/** Inline SVG data URL for crisp previews at any size. */
export async function renderQrPreview(value: string, design: QrDesign): Promise<string> {
  const svg = await renderQrSvg(value, design);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Raster PNG data URL at the requested pixel width (1024 for downloads). */
export async function renderQrPng(value: string, design: QrDesign, size = PNG_EXPORT_SIZE): Promise<string> {
  const QRCode = await loadQrCode();
  return QRCode.toDataURL(value, {
    width: size,
    errorCorrectionLevel: QR_ERROR_CORRECTION,
    margin: QR_MARGIN_MODULES,
    color: colourOptions(design),
  });
}

export function qrFileName(slug: string, extension: "png" | "svg"): string {
  return `qr-${safeFileStem(slug)}.${extension}`;
}

function clickDownload(href: string, filename: string, revokeAfter = false): void {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (revokeAfter) window.setTimeout(() => URL.revokeObjectURL(href), 1500);
}

/** Downloads a 1024 × 1024 PNG built from the given value and design. */
export async function downloadQrPng(value: string, design: QrDesign, slug: string): Promise<void> {
  const dataUrl = await renderQrPng(value, design, PNG_EXPORT_SIZE);
  clickDownload(dataUrl, qrFileName(slug, "png"));
}

/** Downloads a scalable SVG built from the given value and design. */
export async function downloadQrSvg(value: string, design: QrDesign, slug: string): Promise<void> {
  const svg = await renderQrSvg(value, design);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  clickDownload(url, qrFileName(slug, "svg"), true);
}
