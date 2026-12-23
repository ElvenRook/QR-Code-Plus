"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { AlertCircle, AlertTriangle, Info, Loader2, Save } from "lucide-react";
import { updateQr } from "@/app/dashboard/actions";
import { QrDesignStudio } from "@/components/qr/design-studio";
import { QrPreview } from "@/components/qr/qr-preview";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { inputClass, labelClass } from "@/components/ui/styles";
import { assessQrDesign, type QrDesign } from "@/lib/color";
import type { QrCodeFields, QrCodeRecord } from "@/lib/types";
import { buildPublicQrUrl } from "@/lib/url";
import { validateDestinationUrl, validateName } from "@/lib/validation";

interface EditQrDialogProps {
  qr: QrCodeRecord;
  origin: string;
  onClose: () => void;
  onSaved: (updated: QrCodeFields, designChanged: boolean) => void;
  onSessionExpired: () => void;
}

/**
 * Edit flow. Destination and name changes never affect the printed pattern;
 * colour changes do, so they require an explicit confirmation first.
 */
export function EditQrDialog({
  qr,
  origin,
  onClose,
  onSaved,
  onSessionExpired,
}: EditQrDialogProps) {
  const [name, setName] = useState(qr.name);
  const [destination, setDestination] = useState(qr.destination_url);
  const [design, setDesign] = useState<QrDesign>({ fg: qr.fg_color, bg: qr.bg_color });
  const [touched, setTouched] = useState({ name: false, destination: false });
  const [attempted, setAttempted] = useState(false);
  const [designConfirmed, setDesignConfirmed] = useState(false);
  const [confirmError, setConfirmError] = useState(false);
  const [showConfirmError, setShowConfirmError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const nameRef = useRef<HTMLInputElement>(null);
  const destinationRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const nameResult = useMemo(() => validateName(name), [name]);
  const urlResult = useMemo(() => validateDestinationUrl(destination), [destination]);
  const assessment = useMemo(() => assessQrDesign(design.fg, design.bg), [design]);
  const publicUrl = useMemo(() => buildPublicQrUrl(origin, qr.slug), [origin, qr.slug]);

  const designChanged = design.fg !== qr.fg_color || design.bg !== qr.bg_color;
  const showNameError = (touched.name || attempted) && !nameResult.ok;
  const showUrlError = (touched.destination || attempted) && !urlResult.ok;
  const designBlocked = assessment.level === "error";

  function handleClose() {
    if (submitting) return;
    onClose();
  }

  function scrollToError() {
    window.setTimeout(() => errorRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 0);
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

    if (designChanged && !designConfirmed) {
      setConfirmError(true);
      setShowConfirmError(true);
      confirmRef.current?.focus();
      scrollToError();
      return;
    }
    setConfirmError(false);
    setShowConfirmError(false);

    setSubmitting(true);
    try {
      const result = await updateQr({
        id: qr.id,
        name: nameResult.value,
        destinationUrl: urlResult.value,
        fgColor: design.fg,
        bgColor: design.bg,
      });
      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setServerError(result.error);
        return;
      }
      onSaved(result.data, designChanged);
    } catch {
      setServerError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const errorMessage = serverError
    ? serverError
    : showConfirmError && designChanged && !designConfirmed
      ? "Tick the confirmation box to save the new colours — or switch back to the original design."
      : "";

  return (
    <Modal
      open
      onClose={handleClose}
      title="Edit QR code"
      description="Change where it goes, rename it, or restyle it."
      size="xl"
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-x-6 gap-y-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_264px]"
      >
        {/* Name, destination + design-change notice */}
        <div className="space-y-5 lg:col-start-1 lg:row-start-1">
          <div className="flex items-start gap-2.5 rounded-xl border border-line bg-paper p-3.5">
            <Info size={17} className="mt-0.5 shrink-0 text-ink-soft" aria-hidden="true" />
            <div className="space-y-1 text-[13px] leading-5 text-ink-soft">
              <p>
                <span className="font-semibold text-ink">Changing the destination is safe.</span>{" "}
                Printed codes keep working and point to the new link straight away.
              </p>
              <p>
                <span className="font-semibold text-ink">Changing colours changes the pattern.</span>{" "}
                Copies you already printed will no longer match, so they&apos;d need reprinting.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="edit-name" className={labelClass}>
              Name <span className="font-normal text-muted">(required)</span>
            </label>
            <input
              ref={nameRef}
              id="edit-name"
              name="name"
              type="text"
              autoComplete="off"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, name: true }))}
              aria-invalid={showNameError}
              aria-describedby={showNameError ? "edit-name-error" : undefined}
              className={`${inputClass} mt-2`}
            />
            <div className="mt-2 min-h-5 text-[13px] leading-5">
              {showNameError && !nameResult.ok ? (
                <p
                  id="edit-name-error"
                  role="alert"
                  className="flex items-start gap-1.5 text-danger"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {nameResult.error}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="edit-destination" className={labelClass}>
              Destination URL <span className="font-normal text-muted">(required)</span>
            </label>
            <input
              ref={destinationRef}
              id="edit-destination"
              name="destination"
              type="url"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, destination: true }))}
              aria-invalid={showUrlError}
              aria-describedby={
                showUrlError ? "edit-destination-error" : "edit-destination-hint"
              }
              className={`${inputClass} mt-2`}
            />
            <div className="mt-2 min-h-5 text-[13px] leading-5">
              {showUrlError && !urlResult.ok ? (
                <p
                  id="edit-destination-error"
                  role="alert"
                  className="flex items-start gap-1.5 text-danger"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {urlResult.error}
                </p>
              ) : (
                <p id="edit-destination-hint" className="text-muted">
                  The printed QR code stays exactly the same — it only forwards to this address.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Live preview */}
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
                value={publicUrl}
                fg={design.fg}
                bg={design.bg}
                alt={`Live preview of the updated QR code for ${qr.name}`}
                className="aspect-square w-full"
              />
            </div>
            <p
              className="mt-3 truncate text-center font-mono text-[11px] text-muted"
              title={publicUrl}
            >
              {publicUrl.replace(/^https?:\/\//, "")}
            </p>
            <p className="mt-2 text-center text-[11px] leading-4 text-muted">
              The public link never changes — only what it forwards to.
            </p>
          </div>
        </aside>

        {/* Design studio + design-change confirmation */}
        <div className="space-y-4 lg:col-start-1 lg:row-start-2">
          <QrDesignStudio
            fg={design.fg}
            bg={design.bg}
            onChange={(next) => {
              setDesign(next);
              if (next.fg === qr.fg_color && next.bg === qr.bg_color) {
                setConfirmError(false);
                setShowConfirmError(false);
              }
            }}
          />

          <div aria-live="polite">
            {designChanged && !designBlocked ? (
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-sm leading-5 transition-colors ${
                  confirmError
                    ? "border-danger bg-danger-soft text-danger"
                    : "border-warn/50 bg-warn-soft text-warn"
                }`}
              >
                <input
                  ref={confirmRef}
                  type="checkbox"
                  checked={designConfirmed}
                  onChange={(event) => {
                    setDesignConfirmed(event.target.checked);
                    if (event.target.checked) {
                      setConfirmError(false);
                      setShowConfirmError(false);
                    }
                  }}
                  aria-invalid={confirmError}
                  aria-describedby={confirmError ? "edit-confirm-error" : undefined}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#161713]"
                />
                <span>
                  <AlertTriangle size={15} className="mr-1.5 inline -mt-0.5" aria-hidden="true" />
                  I understand: these colours create a{" "}
                  <span className="font-semibold">new QR pattern</span>, so copies printed with the
                  old design will stop working and need reprinting.
                </span>
              </label>
            ) : null}
          </div>
        </div>

        {/* Errors + actions */}
        <div className="space-y-3 border-t border-line pt-5 lg:col-span-2 lg:col-start-1 lg:row-start-3">
          <div ref={errorRef} aria-live="polite">
            {errorMessage ? (
              <p
                id={confirmError ? "edit-confirm-error" : undefined}
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm leading-5 text-danger"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </p>
            ) : designBlocked ? (
              <p className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm leading-5 text-danger">
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                These colours are too similar to scan reliably. Pick a preset or raise the contrast
                to save your changes.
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
                <Save size={16} aria-hidden="true" />
              )}
              {submitting ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
