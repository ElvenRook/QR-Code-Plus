"use client";

import { useRef, useState } from "react";
import {
  BarChart3,
  Check,
  Copy,
  Download,
  Link2,
  Loader2,
  Pause,
  PencilLine,
  Play,
  Trash2,
} from "lucide-react";
import { QrPreview } from "@/components/qr/qr-preview";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { copyToClipboard } from "@/lib/clipboard";
import { formatNumber, formatRelativeTime, formatShortDate } from "@/lib/format";
import { downloadQrPng, downloadQrSvg } from "@/lib/qr-client";
import type { QrCodeRecord } from "@/lib/types";
import { displayUrl } from "@/lib/url";

interface QrCardProps {
  qr: QrCodeRecord;
  publicUrl: string;
  /** Client clock in ms, or null during SSR / first paint for deterministic output. */
  now: number | null;
  toggling: boolean;
  onEdit: (qr: QrCodeRecord) => void;
  onAnalytics: (qr: QrCodeRecord) => void;
  onToggle: (qr: QrCodeRecord) => void;
  onDelete: (qr: QrCodeRecord) => void;
}

function StatusPill({ active }: { active: boolean }) {
  if (active) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-1 text-[11px] font-semibold leading-none text-ok">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ok" />
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-warn-soft px-2.5 py-1 text-[11px] font-semibold leading-none text-warn">
      <Pause size={11} aria-hidden="true" strokeWidth={2.5} />
      Paused
    </span>
  );
}

/** One QR code in the library: live preview, status, link, stats and actions. */
export function QrCard({
  qr,
  publicUrl,
  now,
  toggling,
  onEdit,
  onAnalytics,
  onToggle,
  onDelete,
}: QrCardProps) {
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState<"png" | "svg" | null>(null);
  const copyTimer = useRef<number | null>(null);

  const design = { fg: qr.fg_color, bg: qr.bg_color };
  const prettyLink = publicUrl.replace(/^https?:\/\//, "");

  const lastScan = qr.last_scan_at
    ? now !== null
      ? formatRelativeTime(qr.last_scan_at, now)
      : formatShortDate(qr.last_scan_at)
    : null;

  async function handleCopy() {
    const ok = await copyToClipboard(publicUrl);
    if (!ok) {
      notify("Couldn't copy automatically. Select the link and copy it manually.", "error");
      return;
    }
    setCopied(true);
    notify("Public link copied — this is what the printed QR code points to.");
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  async function handleDownload(format: "png" | "svg") {
    if (downloading) return;
    setDownloading(format);
    try {
      if (format === "png") {
        await downloadQrPng(publicUrl, design, qr.slug);
        notify(`PNG download started for “${qr.name}” (1024 × 1024).`);
      } else {
        await downloadQrSvg(publicUrl, design, qr.slug);
        notify(`SVG download started for “${qr.name}”.`);
      }
    } catch {
      notify("We couldn't create that download. Check your browser settings and try again.", "error");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <article className="flex flex-col rounded-card border border-line bg-surface shadow-card transition-shadow duration-200 hover:shadow-lift">
      <div className="flex gap-4 p-4 sm:p-5">
        <div
          className="shrink-0 self-start overflow-hidden rounded-xl border border-line p-1"
          style={{ backgroundColor: qr.bg_color }}
        >
          <QrPreview
            value={publicUrl}
            fg={qr.fg_color}
            bg={qr.bg_color}
            alt={`QR code for ${qr.name}`}
            className="h-[72px] w-[72px] sm:h-[88px] sm:w-[88px]"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5">
            <h3 className="min-w-0 break-words text-[15px] font-semibold leading-6 text-ink sm:text-base">
              {qr.name}
            </h3>
            <StatusPill active={qr.is_active} />
          </div>

          <p className="mt-1 flex items-center gap-1.5 text-[13px] leading-5 text-muted">
            <Link2 size={14} className="shrink-0" aria-hidden="true" />
            <span className="sr-only">Destination: </span>
            <span className="truncate" title={qr.destination_url}>
              {displayUrl(qr.destination_url)}
            </span>
          </p>

          <dl className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[13px] leading-5">
            <div className="flex items-baseline gap-1.5">
              <dt className="text-muted">Scans</dt>
              <dd className="font-semibold tabular-nums text-ink">{formatNumber(qr.scan_count)}</dd>
            </div>
            <div className="flex items-baseline gap-1.5">
              <dt className="text-muted">Last scan</dt>
              <dd
                className="font-medium text-ink-soft"
                title={now !== null && qr.last_scan_at ? new Date(qr.last_scan_at).toLocaleString() : undefined}
              >
                {lastScan ?? "None yet"}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mx-4 flex items-center gap-1 rounded-xl border border-line bg-paper pl-3 pr-1 sm:mx-5">
        <span className="sr-only">Public QR link:</span>
        <code
          className="min-w-0 flex-1 truncate py-2 font-mono text-xs text-ink-soft"
          title={publicUrl}
        >
          {prettyLink}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy public link for ${qr.name}`}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-ink/[.06] hover:text-ink"
        >
          {copied ? (
            <Check size={14} className="text-ok" aria-hidden="true" />
          ) : (
            <Copy size={14} aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
        <span aria-live="polite" className="sr-only">
          {copied ? "Public link copied to clipboard" : ""}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-3 sm:px-5">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onAnalytics(qr)}
          aria-label={`View analytics for ${qr.name}`}
        >
          <BarChart3 size={15} aria-hidden="true" />
          Analytics
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onEdit(qr)}
          aria-label={`Edit ${qr.name}`}
        >
          <PencilLine size={15} aria-hidden="true" />
          Edit
        </Button>
        <Button
          size="sm"
          variant={qr.is_active ? "ghost" : "secondary"}
          onClick={() => onToggle(qr)}
          disabled={toggling}
          aria-label={qr.is_active ? `Pause ${qr.name}` : `Resume ${qr.name}`}
        >
          {toggling ? (
            <Loader2 size={15} className="animate-spin" aria-hidden="true" />
          ) : qr.is_active ? (
            <Pause size={15} aria-hidden="true" />
          ) : (
            <Play size={15} aria-hidden="true" />
          )}
          {qr.is_active ? "Pause" : "Resume"}
        </Button>

        <div className="ml-auto flex items-center gap-0.5">
          {(["png", "svg"] as const).map((format) => (
            <button
              key={format}
              type="button"
              onClick={() => handleDownload(format)}
              disabled={downloading !== null}
              aria-label={`Download ${qr.name} as ${format.toUpperCase()}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-ink/[.06] hover:text-ink disabled:pointer-events-none disabled:opacity-55"
            >
              {downloading === format ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <Download size={15} aria-hidden="true" />
              )}
              {format.toUpperCase()}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onDelete(qr)}
            aria-label={`Delete ${qr.name}`}
            title="Delete QR code"
            className="grid h-10 w-10 place-items-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
