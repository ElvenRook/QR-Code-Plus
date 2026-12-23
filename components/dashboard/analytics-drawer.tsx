"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Globe2,
  MonitorSmartphone,
  Pause,
  RefreshCw,
  ScanLine,
  TrendingUp,
} from "lucide-react";
import { getQrAnalytics } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  countryLabel,
  formatDateTime,
  formatDayLong,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  formatWeekdayShort,
  pluralise,
} from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { CountryBreakdown, QrAnalytics, QrCodeRecord } from "@/lib/types";

interface AnalyticsDrawerProps {
  qr: QrCodeRecord;
  onClose: () => void;
  onSessionExpired: () => void;
}

type DrawerState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: QrAnalytics };

const MAX_COUNTRIES_SHOWN = 8;

/**
 * Per-QR analytics drawer. Data is loaded lazily the first time it opens,
 * aggregated in Postgres in the viewer's timezone from real scan rows only.
 */
export function AnalyticsDrawer({ qr, onClose, onSessionExpired }: AnalyticsDrawerProps) {
  const [state, setState] = useState<DrawerState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const now = useNow(60_000);

  // Lazy-load analytics when the drawer opens (and again whenever "Try again"
  // or "Refresh" increments `attempt`). The initial state is already "loading".
  useEffect(() => {
    let cancelled = false;

    let timezone = "UTC";
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      // Fall back to UTC.
    }

    getQrAnalytics(qr.id, timezone)
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          if (result.code === "unauthorized") {
            onSessionExpired();
            return;
          }
          setState({ status: "error", message: result.error });
          return;
        }
        setState({ status: "ready", data: result.data });
      })
      .catch(() => {
        if (cancelled) return;
        setState({
          status: "error",
          message: "We couldn't load analytics. Check your connection and try again.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [qr.id, attempt, onSessionExpired]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  return (
    <Modal
      open
      onClose={onClose}
      title="Scan analytics"
      description={`${qr.name} · real scans only`}
      variant="drawer"
    >
      {state.status === "loading" ? <LoadingState /> : null}

      {state.status === "error" ? (
        <div className="p-5 sm:p-6">
          <div role="alert" className="rounded-2xl border border-line bg-surface p-6 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-danger-soft text-danger">
              <AlertCircle size={22} aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-ink">
              We couldn&apos;t load these numbers
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-muted">{state.message}</p>
            <Button variant="secondary" size="sm" className="mt-5" onClick={retry}>
              <RefreshCw size={14} aria-hidden="true" />
              Try again
            </Button>
          </div>
        </div>
      ) : null}

      {state.status === "ready" ? (
        <div className="space-y-5 p-5 sm:p-6">
          {!qr.is_active ? (
            <p className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-3 text-[13px] leading-5 text-warn">
              <Pause size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                This QR code is paused. New scans aren&apos;t being counted until you resume it.
              </span>
            </p>
          ) : null}

          {state.data.totalScans === 0 ? (
            <EmptyAnalytics qr={qr} />
          ) : (
            <AnalyticsBody data={state.data} now={now} />
          )}

          <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-muted">
              Counted in your local timezone ({state.data.timezone}). Bot and link-preview traffic
              is excluded.
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={retry}
              className="shrink-0 self-start sm:self-auto"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function LoadingState() {
  return (
    <div role="status" aria-live="polite" className="space-y-4 p-5 sm:p-6">
      <span className="sr-only">Loading analytics…</span>
      <div aria-hidden="true" className="grid grid-cols-3 gap-2.5">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-[68px] animate-pulse rounded-xl border border-line bg-surface" />
        ))}
      </div>
      <div aria-hidden="true" className="h-52 animate-pulse rounded-2xl border border-line bg-surface" />
      <div aria-hidden="true" className="h-36 animate-pulse rounded-2xl border border-line bg-surface" />
      <div aria-hidden="true" className="h-36 animate-pulse rounded-2xl border border-line bg-surface" />
    </div>
  );
}

function EmptyAnalytics({ qr }: { qr: QrCodeRecord }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-5 py-10 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-line bg-paper text-ink-soft">
        <ScanLine size={24} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-lg font-semibold tracking-tight text-ink">No scans yet</h3>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted">
        When someone scans this code, it will show up here within a few seconds. Print it or share
        the public link to get your first scan.
      </p>
      <p className="mx-auto mt-4 max-w-xs text-xs leading-5 text-muted">
        {qr.is_active
          ? "This code is active and ready to scan."
          : "Resume this code before sharing it — paused codes don't count scans."}
      </p>
    </div>
  );
}

function AnalyticsBody({ data, now }: { data: QrAnalytics; now: number | null }) {
  const lastScan = data.lastScanAt
    ? now !== null
      ? `${formatRelativeTime(data.lastScanAt, now)} · ${formatDateTime(data.lastScanAt)}`
      : formatDateTime(data.lastScanAt)
    : "—";

  return (
    <>
      {/* Headline numbers */}
      <section aria-label="Scan summary">
        <dl className="grid grid-cols-3 gap-2.5">
          <StatCard label="Total scans" value={formatNumber(data.totalScans)} />
          <StatCard label="Today" value={formatNumber(data.scansToday)} />
          <StatCard label="This week" value={formatNumber(data.scansThisWeek)} />
        </dl>
        <p className="mt-3 text-[13px] leading-5 text-muted">
          Last scan: <span className="font-medium text-ink-soft">{lastScan}</span>
        </p>
        <p className="mt-0.5 text-xs leading-5 text-muted">
          This week counts from Monday in your local timezone.
        </p>
      </section>

      <DailyChart data={data} />
      <DevicesCard data={data} />
      <CountriesCard data={data} />
    </>
  );
}

function StatCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "accent";
}) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface px-3 py-2.5">
      <dt className="truncate text-[11px] font-medium leading-4 text-muted">{label}</dt>
      <dd
        className={`mt-1 text-xl font-semibold tabular-nums tracking-tight ${
          tone === "accent" ? "text-accent" : "text-ink"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function DailyChart({ data }: { data: QrAnalytics }) {
  const maxCount = Math.max(1, ...data.daily.map((day) => day.count));
  const weekTotal = data.daily.reduce((sum, day) => sum + day.count, 0);

  return (
    <section
      aria-labelledby="analytics-daily-heading"
      className="rounded-2xl border border-line bg-surface p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3
          id="analytics-daily-heading"
          className="flex items-center gap-2 text-sm font-semibold text-ink"
        >
          <TrendingUp size={16} className="text-accent" aria-hidden="true" />
          Last 7 days
        </h3>
        <span className="text-xs text-muted">
          {pluralise(weekTotal, "scan")} in this window
        </span>
      </div>

      {data.daily.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Daily numbers aren&apos;t available yet.</p>
      ) : (
        <ol className="mt-4 grid grid-cols-7 items-end gap-1.5 sm:gap-2">
          {data.daily.map((day) => {
            const isToday = day.date === data.today;
            const heightPct =
              day.count > 0 ? Math.max(8, Math.round((day.count / maxCount) * 100)) : 0;
            return (
              <li key={day.date} className="flex min-w-0 flex-col items-center gap-1.5">
                <span className="sr-only">
                  {formatDayLong(day.date)}
                  {isToday ? " (today)" : ""}: {pluralise(day.count, "scan")}
                </span>
                <span
                  aria-hidden="true"
                  className="text-[11px] font-medium tabular-nums text-ink-soft"
                >
                  {formatNumber(day.count)}
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-28 w-full items-end justify-center rounded-lg bg-paper"
                >
                  {day.count > 0 ? (
                    <span
                      className={`w-full max-w-7 rounded-t-md ${isToday ? "bg-accent" : "bg-ink"}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  ) : (
                    <span className="mb-0 h-[3px] w-full max-w-7 rounded-full bg-line" />
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-full truncate text-center text-[10px] leading-4 ${
                    isToday ? "font-semibold text-ink" : "text-muted"
                  }`}
                >
                  {isToday ? "Today" : formatWeekdayShort(day.date)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function DevicesCard({ data }: { data: QrAnalytics }) {
  const total = data.devices.reduce((sum, item) => sum + item.count, 0);

  return (
    <section
      aria-labelledby="analytics-devices-heading"
      className="rounded-2xl border border-line bg-surface p-4"
    >
      <h3
        id="analytics-devices-heading"
        className="flex items-center gap-2 text-sm font-semibold text-ink"
      >
        <MonitorSmartphone size={16} className="text-accent" aria-hidden="true" />
        Devices
      </h3>

      {data.devices.length === 0 || total === 0 ? (
        <p className="mt-3 text-sm text-muted">Device information isn&apos;t available yet.</p>
      ) : (
        <ul className="mt-4 space-y-3.5">
          {data.devices.map((item) => {
            const width = Math.max(2, (item.count / total) * 100);
            return (
              <li key={item.device}>
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="font-medium text-ink-soft">{item.device}</span>
                  <span className="whitespace-nowrap tabular-nums text-muted">
                    <span className="font-semibold text-ink">{formatNumber(item.count)}</span> ·{" "}
                    {formatPercent(item.count, total)}
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-deep"
                >
                  <div
                    className="h-full rounded-full bg-ink"
                    style={{ width: `${width}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function CountriesCard({ data }: { data: QrAnalytics }) {
  const total = data.countries.reduce((sum, item) => sum + item.count, 0);
  const shown = data.countries.slice(0, MAX_COUNTRIES_SHOWN);

  return (
    <section
      aria-labelledby="analytics-countries-heading"
      className="rounded-2xl border border-line bg-surface p-4"
    >
      <h3
        id="analytics-countries-heading"
        className="flex items-center gap-2 text-sm font-semibold text-ink"
      >
        <Globe2 size={16} className="text-accent" aria-hidden="true" />
        Countries
      </h3>

      {data.countries.length === 0 || total === 0 ? (
        <p className="mt-3 text-sm leading-6 text-muted">
          No country information yet. Country is estimated from the network location when a scan
          arrives, and it isn&apos;t always available.
        </p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-line">
            {shown.map((item) => (
              <CountryRow key={item.country} item={item} total={total} />
            ))}
          </ul>
          <p className="mt-3 text-xs leading-5 text-muted">
            {data.countries.length > shown.length
              ? `Showing the top ${shown.length} of ${data.countries.length} countries. `
              : ""}
            Based on network location where available, so some scans may show as Unknown.
          </p>
        </>
      )}
    </section>
  );
}

function CountryRow({ item, total }: { item: CountryBreakdown; total: number }) {
  const label = item.country === "Unknown" ? "Unknown" : countryLabel(item.country);
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate font-medium text-ink-soft">{label}</span>
        {/^[A-Z]{2}$/.test(item.country) && label !== item.country ? (
          <span className="shrink-0 rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted">
            {item.country}
          </span>
        ) : null}
      </span>
      <span className="whitespace-nowrap tabular-nums text-muted">
        <span className="font-semibold text-ink">{formatNumber(item.count)}</span> ·{" "}
        {formatPercent(item.count, total)}
      </span>
    </li>
  );
}
