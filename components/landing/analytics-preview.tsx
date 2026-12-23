import { MonitorSmartphone, TrendingUp } from "lucide-react";

/** Example figures for the marketing illustration only — never used in the product. */
const EXAMPLE_DAYS = [
  { day: "Mon", count: 58, height: 52 },
  { day: "Tue", count: 64, height: 58 },
  { day: "Wed", count: 49, height: 44 },
  { day: "Thu", count: 82, height: 74 },
  { day: "Fri", count: 97, height: 88 },
  { day: "Sat", count: 71, height: 64 },
  { day: "Sun", count: 43, height: 39 },
];

const EXAMPLE_DEVICES = [
  { label: "Mobile", pct: 68 },
  { label: "Desktop", pct: 24 },
  { label: "Tablet", pct: 8 },
];

const EXAMPLE_COUNTRIES = [
  { label: "United Kingdom", count: 214 },
  { label: "United States", count: 63 },
  { label: "Germany", count: 28 },
];

/**
 * Static illustration of the analytics drawer for the landing page.
 * Clearly labelled as example data; real analytics live in the dashboard.
 */
export function AnalyticsPreview() {
  return (
    <div
      role="img"
      aria-label="Illustrative preview of a QR analytics drawer: total scans, scans today, a seven-day bar chart, device split and top countries. Example data."
      className="overflow-hidden rounded-[22px] border border-line bg-surface shadow-lift"
    >
      <div aria-hidden="true">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-ok" />
            <span className="text-sm font-semibold text-ink">Table menu · analytics</span>
          </div>
          <span className="rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-muted">
            Illustrative preview
          </span>
        </div>

        <div className="space-y-5 p-5">
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { label: "Total scans", value: "1,284" },
              { label: "Today", value: "86" },
              { label: "This week", value: "412" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-line bg-paper px-3 py-2.5">
                <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                  {stat.label}
                </div>
                <div className="mt-1 text-xl font-semibold tracking-tight text-ink">{stat.value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-line p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <TrendingUp size={14} className="text-accent" />
                Last 7 days
              </span>
              <span className="text-[11px] text-muted">scans per day</span>
            </div>
            <div className="mt-4 flex h-32 items-end gap-2">
              {EXAMPLE_DAYS.map((entry) => (
                <div key={entry.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] font-medium tabular-nums text-ink-soft">{entry.count}</span>
                  <div
                    className="w-full rounded-t-md bg-ink"
                    style={{ height: `${entry.height}%` }}
                  />
                  <span className="text-[10px] text-muted">{entry.day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-line p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <MonitorSmartphone size={14} className="text-accent" />
                Devices
              </div>
              <div className="mt-3.5 space-y-3">
                {EXAMPLE_DEVICES.map((device) => (
                  <div key={device.label}>
                    <div className="flex justify-between text-xs text-ink-soft">
                      <span>{device.label}</span>
                      <span className="font-medium tabular-nums">{device.pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-deep">
                      <div className="h-full rounded-full bg-ink" style={{ width: `${device.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-line p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <span className="grid h-3.5 w-3.5 place-items-center rounded-full border border-accent text-[8px] font-bold leading-none text-accent">
                  G
                </span>
                Countries
              </div>
              <ul className="mt-3 space-y-2.5 text-xs text-ink-soft">
                {EXAMPLE_COUNTRIES.map((country) => (
                  <li key={country.label} className="flex items-center justify-between gap-2">
                    <span className="truncate">{country.label}</span>
                    <span className="font-medium tabular-nums text-ink">{country.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="text-[11px] leading-4 text-muted">
            Example data shown for illustration. Your workspace only ever shows real scans from your
            own QR codes.
          </p>
        </div>
      </div>
    </div>
  );
}
