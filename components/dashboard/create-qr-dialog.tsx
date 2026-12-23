"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Plus,
  QrCode,
} from "lucide-react";
import { QrDesignStudio } from "@/components/qr/design-studio";
import { QrPreview } from "@/components/qr/qr-preview";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { inputClass, labelClass } from "@/components/ui/styles";
import { useToast } from "@/components/ui/toast";
import { assessQrDesign, DEFAULT_DESIGN, type QrDesign } from "@/lib/color";
import { copyToClipboard } from "@/lib/clipboard";
import { downloadQrPng, downloadQrSvg } from "@/lib/qr-client";
import { parseQrCodeRecord } from "@/lib/records";
import { createSlugCandidate } from "@/lib/slug";
import type { QrCodeRecord } from "@/lib/types";
import { buildPublicQrUrl } from "@/lib/url";
import { validateDestinationUrl, validateName } from "@/lib/validation";

interface CreateQrDialogProps {
  origin: string;
  onClose: () => void;
  onCreated: (qr: QrCodeRecord) => void;
  onSessionExpired: () => void;
}

const PRINT_NOTE = "This QR code can be printed now. You can change where it goes later.";

/**
 * Create flow: name + destination + design, with a live preview of the exact
 * dynamic code that will be saved. The short link is generated automatically.
 */
export function CreateQrDialog({
  origin,
  onClose,
  onCreated,
  onSessionExpired,
}: CreateQrDialogProps) {
  const { notify } = useToast();
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [design, setDesign] = useState<QrDesign>({ ...DEFAULT_DESIGN });
  const [slug] = useState(() => createSlugCandidate());
  const [touched, setTouched] = useState({ name: false, destination: false });
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [created, setCreated] = useState<QrCodeRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState<"png" | "svg" | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const destinationRef = useRef<HTMLInputElement>(null);

  const nameResult = useMemo(() => validateName(name), [name]);
  const urlResult = useMemo(() => validateDestinationUrl(destination), [destination]);
  const assessment = useMemo(() => assessQrDesign(design.fg, design.bg), [design]);
  const previewUrl = useMemo(() => buildPublicQrUrl(origin, slug), [origin, slug]);

  const showNameError = (touched.name || attempted) && !nameResult.ok;
  const showUrlError = (touched.destination || attempted) && !urlResult.ok;
  const designBlocked = assessment.level === "error";

  function handleClose() {
    if (submitting) return;
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    setServerError("");
    if (!nameResult.ok) {
      nameRef.current?.focus();
      return;
    }
    if (!urlResult.ok) {
      destinationRef.current?.focus();
      return;
    }
    if (designBlocked || submitting) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nameResult.value,
          destination_url: urlResult.value,
          fg_color: design.fg,
          bg_color: design.bg,
          slug,
        }),
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) {
        const rawError =
          payload && typeof payload === "object"
            ? (payload as { error?: unknown }).error
            : null;
        setServerError(
          typeof rawError === "string" && rawError.trim()
            ? rawError
            : "We couldn't save your QR code right now. Please try again.",
        );
        return;
      }

      const qr = parseQrCodeRecord(
        payload && typeof payload === "object" ? (payload as { qr?: unknown }).qr : null,
      );
      if (!qr) {
        setServerError(
          "Your QR code was probably saved, but we couldn't read the response. Close this dialog and check your library.",
        );
        return;
      }
      setCreated(qr);
      onCreated(qr);
    } catch {
      setServerError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    const savedUrl = buildPublicQrUrl(origin, created.slug);
    const savedDesign = { fg: created.fg_color, bg: created.bg_color };

    async function handleCopySaved() {
      const ok = await copyToClipboard(savedUrl);
      if (ok) {
        setCopied(true);
        notify("Public link copied — this is what the printed QR code points to.");
        window.setTimeout(() => setCopied(false), 2000);
      } else {
        notify("Couldn't copy automatically. Select the link and copy it manually.", "error");
      }
    }

    async function handleDownloadSaved(format: "png" | "svg") {
      if (downloading) return;
      setDownloading(format);
      try {
        if (format === "png") await downloadQrPng(savedUrl, savedDesign, created!.slug);
        else await downloadQrSvg(savedUrl, savedDesign, created!.slug);
        notify(
          format === "png"
            ? "PNG download started (1024 × 1024)."
            : "SVG download started.",
        );
      } catch {
        notify("We couldn't create that download. Check your browser settings and try again.", "error");
      } finally {
        setDownloading(null);
      }
    }

    return (
      <Modal
        open
        onClose={onClose}
        title="Your QR code is ready"
        description="Saved to your workspace and ready to print."
        size="lg"
      >
        <p role="status" className="sr-only">
          QR code saved. {PRINT_NOTE}
        </p>
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div
              className="mx-auto w-full max-w-[190px] shrink-0 rounded-2xl border border-line p-2.5 shadow-card"
              style={{ backgroundColor: savedDesign.bg }}
            >
              <QrPreview
                value={savedUrl}
                fg={savedDesign.fg}
                bg={savedDesign.bg}
                alt={`QR code for ${created.name}`}
                className="aspect-square w-full"
                debounceMs={0}
              />
            </div>

            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-2.5 py-1 text-[11px] font-semibold text-ok">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ok" />
                Active
              </span>
              <h3 className="mt-2.5 break-words text-xl font-semibold tracking-tight text-ink">
                {created.name}
              </h3>
              <p className="mt-1 break-all text-sm leading-6 text-muted">
                {created.destination_url}
              </p>

              <div className="mt-4 flex items-center gap-1 rounded-xl border border-line bg-paper pl-3 pr-1">
                <span className="sr-only">Public QR link:</span>
                <code
                  className="min-w-0 flex-1 truncate py-2 font-mono text-xs text-ink-soft"
                  title={savedUrl}
                >
                  {savedUrl.replace(/^https?:\/\//, "")}
                </code>
                <button
                  type="button"
                  onClick={handleCopySaved}
                  aria-label="Copy public link"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-soft transition-colors hover:bg-ink/[.06] hover:text-ink"
                >
                  {copied ? (
                    <Check size={14} className="text-ok" aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-paper p-3.5">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
                <p className="text-sm leading-6 text-ink-soft">{PRINT_NOTE}</p>
              </div>

              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                <Button
                  variant="secondary"
                  onClick={() => handleDownloadSaved("png")}
                  disabled={downloading !== null}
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
                  onClick={() => handleDownloadSaved("svg")}
                  disabled={downloading !== null}
                >
                  {downloading === "svg" ? (
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Download size={16} aria-hidden="true" />
                  )}
                  SVG · vector
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-line pt-5">
            <Button onClick={onClose}>
              Done
              <QrCode size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={handleClose}
      title="Create a new QR code"
      description="Name it, paste where it should go, and make it yours. You can change everything later."
      size="xl"
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-x-6 gap-y-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_264px]"
      >
        {/* Name + destination */}
        <div className="space-y-5 lg:col-start-1 lg:row-start-1">
          <div>
            <label htmlFor="create-name" className={labelClass}>
              Name <span className="font-normal text-muted">(required)</span>
            </label>
            <input
              ref={nameRef}
              id="create-name"
              name="name"
              type="text"
              autoComplete="off"
              placeholder="e.g. Table menu — inside"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, name: true }))}
              aria-invalid={showNameError}
              aria-describedby={showNameError ? "create-name-error" : "create-name-hint"}
              className={`${inputClass} mt-2`}
            />
            <div className="mt-2 min-h-5 text-[13px] leading-5">
              {showNameError && !nameResult.ok ? (
                <p
                  id="create-name-error"
                  role="alert"
                  className="flex items-start gap-1.5 text-danger"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {nameResult.error}
                </p>
              ) : (
                <p id="create-name-hint" className="text-muted">
                  Only you see this — it isn&apos;t printed on the code.
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="create-destination" className={labelClass}>
              Destination URL <span className="font-normal text-muted">(required)</span>
            </label>
            <input
              ref={destinationRef}
              id="create-destination"
              name="destination"
              type="url"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              placeholder="https://your-link.com/page"
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, destination: true }))}
              aria-invalid={showUrlError}
              aria-describedby={
                showUrlError ? "create-destination-error" : "create-destination-hint"
              }
              className={`${inputClass} mt-2`}
            />
            <div className="mt-2 min-h-5 text-[13px] leading-5">
              {showUrlError && !urlResult.ok ? (
                <p
                  id="create-destination-error"
                  role="alert"
                  className="flex items-start gap-1.5 text-danger"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {urlResult.error}
                </p>
              ) : (
                <p
                  id="create-destination-hint"
                  className={urlResult.ok && destination.trim() ? "text-ok" : "text-muted"}
                >
                  {urlResult.ok && destination.trim()
                    ? "Looks good — this link passed validation."
                    : "Start with https://. You can change this destination whenever you like."}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Live preview — appears after the fields on mobile, beside them on desktop */}
        <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Live preview
            </p>
            <div
              className="mt-3 rounded-2xl border border-line p-2 shadow-card"
              style={{ backgroundColor: design.bg }}
            >
              <QrPreview
                value={previewUrl}
                fg={design.fg}
                bg={design.bg}
                alt="Live preview of your dynamic QR code"
                className="aspect-square w-full"
              />
            </div>
            <p
              className="mt-3 truncate text-center font-mono text-[11px] text-muted"
              title={previewUrl}
            >
              {previewUrl.replace(/^https?:\/\//, "")}
            </p>
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2.5">
              <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-ok" aria-hidden="true" />
              <p className="text-xs leading-5 text-ink-soft">{PRINT_NOTE}</p>
            </div>
          </div>
        </aside>

        {/* Design studio */}
        <div className="lg:col-start-1 lg:row-start-2">
          <QrDesignStudio fg={design.fg} bg={design.bg} onChange={setDesign} />
        </div>

        {/* Errors + actions */}
        <div className="space-y-3 border-t border-line pt-5 lg:col-span-2 lg:col-start-1 lg:row-start-3">
          <div aria-live="polite">
            {serverError ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm leading-5 text-danger"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  {serverError}{" "}
                  {serverError.toLowerCase().includes("session") ? (
                    <Link href="/login?next=/dashboard" className="font-semibold underline">
                      Sign in
                    </Link>
                  ) : null}
                </span>
              </p>
            ) : designBlocked ? (
              <p className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm leading-5 text-danger">
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                These colours are too similar to scan reliably. Pick a preset or raise the contrast
                to save this QR code.
              </p>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Button variant="ghost" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || designBlocked}>
              {submitting ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <Plus size={16} aria-hidden="true" />
              )}
              {submitting ? "Creating…" : "Create QR code"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
