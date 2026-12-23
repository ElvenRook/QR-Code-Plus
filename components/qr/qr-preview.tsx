"use client";

import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { renderQrPreview } from "@/lib/qr-client";

interface QrPreviewProps {
  /** The exact text encoded in the QR code. Empty string shows the idle state. */
  value: string;
  fg: string;
  bg: string;
  alt: string;
  className?: string;
  debounceMs?: number;
}

/**
 * Renders a crisp SVG QR preview (as an inline data URL) from the real QR
 * configuration. Generation is async, cancellable and debounced so typing a
 * URL never blocks the UI.
 */
export function QrPreview({ value, fg, bg, alt, className = "", debounceMs = 100 }: QrPreviewProps) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!value) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      renderQrPreview(value, { fg, bg })
        .then((dataUrl) => {
          if (cancelled) return;
          setSrc(dataUrl);
          setFailed(false);
        })
        .catch(() => {
          if (cancelled) return;
          setFailed(true);
        });
    }, debounceMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, fg, bg, debounceMs]);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={`${alt} — preview unavailable`}
        className={`grid place-items-center bg-paper text-muted ${className}`}
      >
        <span className="flex flex-col items-center gap-1.5 p-2 text-center text-[11px] leading-tight">
          <ImageOff size={20} aria-hidden="true" />
          Preview unavailable
        </span>
      </div>
    );
  }

  if (!value || !src) {
    return (
      <div
        role="img"
        aria-label={`${alt} — generating preview`}
        className={`grid place-items-center bg-paper ${className}`}
      >
        <span
          aria-hidden="true"
          className="h-7 w-7 animate-spin rounded-full border-2 border-line-strong border-t-ink"
        />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL; next/image adds nothing here.
    <img
      src={src}
      alt={alt}
      className={`block h-full w-full ${className}`}
      draggable={false}
    />
  );
}
