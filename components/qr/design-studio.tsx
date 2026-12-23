"use client";

import { useId } from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import {
  activePresetId,
  assessQrDesign,
  formatContrast,
  QR_PRESETS,
} from "@/lib/color";

interface QrDesignStudioProps {
  fg: string;
  bg: string;
  onChange: (next: { fg: string; bg: string }) => void;
}

/**
 * Design presets, custom colours and live scannability feedback.
 * The same contrast rules are enforced again on the server.
 */
export function QrDesignStudio({ fg, bg, onChange }: QrDesignStudioProps) {
  const idPrefix = useId();
  const activePreset = activePresetId({ fg, bg });

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm font-medium text-ink">Presets</legend>
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {QR_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ fg: preset.fg, bg: preset.bg })}
                className={`flex h-11 items-center gap-2.5 rounded-xl border px-2.5 text-left text-[13px] font-medium transition-colors ${
                  active
                    ? "border-ink bg-ink text-paper"
                    : "border-line bg-surface text-ink hover:border-line-strong"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-black/10"
                  style={{ backgroundColor: preset.bg }}
                >
                  <span className="grid h-3 w-3 grid-cols-2 gap-[1.5px]">
                    <span className="rounded-[1px]" style={{ backgroundColor: preset.fg }} />
                    <span className="rounded-[1px]" style={{ backgroundColor: preset.fg }} />
                    <span className="rounded-[1px]" style={{ backgroundColor: preset.fg }} />
                    <span className="rounded-[1px]" style={{ backgroundColor: preset.fg }} />
                  </span>
                </span>
                <span className="truncate">{preset.name}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <ColourField
          id={`${idPrefix}-fg`}
          label="Pattern colour"
          value={fg}
          onChange={(value) => onChange({ fg: value, bg })}
        />
        <ColourField
          id={`${idPrefix}-bg`}
          label="Background"
          value={bg}
          onChange={(value) => onChange({ fg, bg: value })}
        />
      </div>

      <DesignFeedback fg={fg} bg={bg} />
    </div>
  );
}

function ColourField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-2.5">
      <label htmlFor={id} className="block text-xs font-medium text-muted">
        {label}
      </label>
      <div className="mt-2 flex items-center gap-2.5">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
          className="h-10 w-11 shrink-0 cursor-pointer appearance-none rounded-lg border border-line-strong bg-transparent p-0 [&::-moz-color-swatch]:rounded-[7px] [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-[7px] [&::-webkit-color-swatch]:border-0"
        />
        <span className="font-mono text-[13px] uppercase text-ink-soft">{value}</span>
      </div>
    </div>
  );
}

/** Live contrast ratio and plain-English warnings about scannability. */
export function DesignFeedback({ fg, bg }: { fg: string; bg: string }) {
  const assessment = assessQrDesign(fg, bg);
  const good = assessment.level === "good";
  const warning = assessment.level === "warning";

  return (
    <div aria-live="polite" className="space-y-2">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper px-3 py-2.5 text-[13px]">
        <span className="text-muted">Contrast ratio</span>
        <span
          className={`inline-flex items-center gap-1.5 font-medium ${
            good ? "text-ok" : warning ? "text-warn" : "text-danger"
          }`}
        >
          {good ? (
            <CheckCircle2 size={15} aria-hidden="true" />
          ) : warning ? (
            <AlertTriangle size={15} aria-hidden="true" />
          ) : (
            <XCircle size={15} aria-hidden="true" />
          )}
          {formatContrast(assessment.ratio)} · {good ? "Great" : warning ? "Caution" : "Too low"}
        </span>
      </div>

      {assessment.errors.map((message) => (
        <p
          key={message}
          className="flex gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-[13px] leading-5 text-danger"
        >
          <XCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </p>
      ))}
      {assessment.warnings.map((message) => (
        <p
          key={message}
          className="flex gap-2 rounded-xl bg-warn-soft px-3 py-2.5 text-[13px] leading-5 text-warn"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </p>
      ))}
    </div>
  );
}
