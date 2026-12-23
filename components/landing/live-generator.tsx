"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Download,
  Loader2,
  QrCode,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import { QrDesignStudio } from "@/components/qr/design-studio";
import { QrPreview } from "@/components/qr/qr-preview";
import { Button } from "@/components/ui/button";
import { inputClass, labelClass } from "@/components/ui/styles";
import { DEFAULT_DESIGN } from "@/lib/color";
import { useDebouncedValue } from "@/lib/hooks";
import { downloadQrPng, downloadQrSvg } from "@/lib/qr-client";
import { validateDestinationUrl } from "@/lib/validation";

const EXAMPLES = [
  { label: "Restaurant menu", url: "https://example.com/menu" },
  { label: "Review page", url: "https://example.com/reviews" },
  { label: "Event details", url: "https://example.com/event" },
];

/**
 * Public live QR generator. Works without an account and creates a genuine
 * static QR code (downloads encode the URL directly). Dynamic codes — the ones
 * you can edit after printing and track — are explained and linked below.
 */
export function LiveGenerator() {
  const [url, setUrl] = useState("");
  const [design, setDesign] = useState({ ...DEFAULT_DESIGN });
  const [showDesign, setShowDesign] = useState(false);
  const [downloading, setDownloading] = useState<"png" | "svg" | null>(null);
  const [downloadNote, setDownloadNote] = useState("");
  const [downloadError, setDownloadError] = useState("");

  const validation = useMemo(() => validateDestinationUrl(url), [url]);
  const debouncedValue = useDebouncedValue(validation.ok ? validation.value : "", 250);
  const hasInput = url.trim().length > 0;
  const errorId = "generator-url-error";
  const hintId = "generator-url-hint";
  const designId = "generator-design";

  async function handleDownload(format: "png" | "svg") {
    if (!validation.ok || downloading) return;
    setDownloading(format);
    setDownloadNote("");
    setDownloadError("");
    try {
      if (format === "png") {
        await downloadQrPng(validation.value, design, "static");
        setDownloadNote("Static PNG download started (1024 × 1024).");
      } else {
        await downloadQrSvg(validation.value, design, "static");
        setDownloadNote("Static SVG download started.");
      }
    } catch {
      setDownloadError("We couldn't create that download. Check your browser settings and try again.");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <section
      id="generator"
      aria-labelledby="generator-heading"
      className="overflow-hidden rounded-[22px] border border-line bg-surface shadow-lift"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <h2 id="generator-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <QrCode size={16} className="text-accent" aria-hidden="true" />
          Live QR generator
        </h2>
        <span className="text-xs text-muted">Free · no account needed</span>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        <div>
          <label htmlFor="generator-url" className={labelClass}>
            Destination URL
          </label>
          <div className="relative mt-2">
            <input
              id="generator-url"
              type="url"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              placeholder="https://your-link.com"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              aria-invalid={hasInput && !validation.ok}
              aria-describedby={hasInput && !validation.ok ? `${errorId} ${hintId}` : hintId}
              className={`${inputClass} pr-10`}
            />
            {hasInput && validation.ok ? (
              <CheckCircle2
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ok"
              />
            ) : null}
          </div>
          <p id={hintId} className={hasInput ? "sr-only" : "mt-2 text-[13px] leading-5 text-muted"}>
            Only http:// and https:// links work. Paste the page you want people to reach.
          </p>
          <div className="mt-2 min-h-5 text-[13px] leading-5" aria-live="polite">
            {hasInput && !validation.ok ? (
              <p id={errorId} role="alert" className="flex items-start gap-1.5 text-danger">
                <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                {validation.error}
              </p>
            ) : hasInput && validation.ok ? (
              <p className="text-ok">Looks good — your preview is ready.</p>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted">Try:</span>
            {EXAMPLES.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => {
                  setUrl(example.url);
                  setDownloadNote("");
                  setDownloadError("");
                }}
                className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-paper flex flex-col items-center justify-center rounded-2xl border border-line px-4 py-6">
          <div
            className="aspect-square w-full max-w-[216px] overflow-hidden rounded-2xl border border-line shadow-card"
            style={debouncedValue ? { backgroundColor: design.bg } : undefined}
          >
            {debouncedValue ? (
              <QrPreview
                value={debouncedValue}
                fg={design.fg}
                bg={design.bg}
                alt="QR code preview for your link"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-surface p-4 text-center">
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-paper text-muted">
                  <QrCode size={20} aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-ink">Your QR code appears here</p>
                <p className="text-xs leading-5 text-muted">
                  Enter a link above or pick an example to see it live.
                </p>
              </div>
            )}
          </div>
          <p className="mt-3 text-center text-xs text-muted">
            {debouncedValue
              ? "Static code — encodes your link directly."
              : "Nothing is uploaded. The code is drawn in your browser."}
          </p>
        </div>

        <div>
          <button
            type="button"
            aria-expanded={showDesign}
            aria-controls={designId}
            onClick={() => setShowDesign((open) => !open)}
            className="flex w-full items-center justify-between rounded-xl border border-line bg-paper px-3.5 py-3 text-sm font-medium text-ink transition-colors hover:border-line-strong"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={16} aria-hidden="true" />
              Customise colours
            </span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`transition-transform duration-200 ${showDesign ? "rotate-180" : ""}`}
            />
          </button>
          <div id={designId} hidden={!showDesign} className="mt-3">
            {showDesign ? <QrDesignStudio fg={design.fg} bg={design.bg} onChange={setDesign} /> : null}
          </div>
        </div>

        <div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={() => handleDownload("png")}
              disabled={!validation.ok || downloading !== null}
            >
              {downloading === "png" ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <Download size={16} aria-hidden="true" />
              )}
              PNG · 1024px
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleDownload("svg")}
              disabled={!validation.ok || downloading !== null}
            >
              {downloading === "svg" ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <Download size={16} aria-hidden="true" />
              )}
              SVG · vector
            </Button>
          </div>
          <p aria-live="polite" className="mt-2 min-h-5 text-[13px] text-muted">
            {downloadError ? (
              <span role="alert" className="text-danger">
                {downloadError}
              </span>
            ) : (
              downloadNote
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-ink/10 bg-ink p-4 text-paper sm:p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-accent-bright">
              <Zap size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Want to change where it goes after printing?</p>
              <p className="mt-1 text-[13px] leading-5 text-night-muted">
                Static codes are fixed forever. A free QR Studio account turns this into a dynamic
                code: saving, editing the destination and scan analytics all live in your workspace.
              </p>
              <Link
                href="/login?mode=signup"
                className="on-night mt-3 inline-flex h-11 items-center gap-1.5 rounded-xl bg-paper px-4 text-sm font-medium text-ink transition-colors hover:bg-white"
              >
                Make this dynamic
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
