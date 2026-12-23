"use client";

import { useCallback, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronDown,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { deleteQr, setQrActive } from "@/app/dashboard/actions";
import { AnalyticsDrawer } from "@/components/dashboard/analytics-drawer";
import { CreateQrDialog } from "@/components/dashboard/create-qr-dialog";
import { EditQrDialog } from "@/components/dashboard/edit-qr-dialog";
import { QrCard } from "@/components/dashboard/qr-card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { eyebrowClass, inputClass } from "@/components/ui/styles";
import { useToast } from "@/components/ui/toast";
import { formatNumber, pluralise } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { QrCodeFields, QrCodeRecord } from "@/lib/types";
import { buildPublicQrUrl } from "@/lib/url";

type StatusFilter = "all" | "active" | "paused";
type SortKey = "newest" | "scanned" | "recent" | "alphabetical";

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
];

const SORTS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "scanned", label: "Most scanned" },
  { value: "recent", label: "Recently scanned" },
  { value: "alphabetical", label: "Alphabetical (A–Z)" },
];

const EMPTY_STEPS = [
  {
    title: "Name it & paste a link",
    text: "Give it a name you'll recognise and the page people should reach. Pick colours that suit your print.",
  },
  {
    title: "Download & print",
    text: "Save a 1024 px PNG or a vector SVG. The pattern points to your QR Studio short link, not the destination.",
  },
  {
    title: "Change it anytime",
    text: "New menu, new offer, new page? Update the destination here. Printed codes keep working.",
  },
];

function timestamp(value: string | null): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
}

interface DashboardClientProps {
  initialCodes: QrCodeRecord[];
  origin: string;
  loadFailed?: boolean;
}

/** Interactive workspace: stats, search/filter/sort, QR library and every dialog. */
export function DashboardClient({ initialCodes, origin, loadFailed = false }: DashboardClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const now = useNow(60_000);
  const [isRefreshing, startRefresh] = useTransition();

  const [codes, setCodes] = useState<QrCodeRecord[]>(initialCodes);
  const [syncedCodes, setSyncedCodes] = useState<QrCodeRecord[]>(initialCodes);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortKey>("newest");

  const [createOpen, setCreateOpen] = useState(false);
  const [editingQr, setEditingQr] = useState<QrCodeRecord | null>(null);
  const [analyticsQr, setAnalyticsQr] = useState<QrCodeRecord | null>(null);
  const [deletingQr, setDeletingQr] = useState<QrCodeRecord | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);

  // Server refreshes (after revalidatePath or router.refresh) hand us a new
  // initialCodes array. Adopt it during render (React's documented pattern for
  // adjusting state when a prop changes) so the library never shows stale rows.
  if (syncedCodes !== initialCodes) {
    setSyncedCodes(initialCodes);
    setCodes(initialCodes);
  }

  const handleSessionExpired = useCallback(() => {
    router.replace("/login?next=/dashboard&error=session");
    router.refresh();
  }, [router]);

  const searchedCodes = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return codes;
    return codes.filter(
      (code) =>
        code.name.toLowerCase().includes(needle) ||
        code.slug.toLowerCase().includes(needle) ||
        code.destination_url.toLowerCase().includes(needle),
    );
  }, [codes, query]);

  const counts = useMemo(
    () => ({
      all: searchedCodes.length,
      active: searchedCodes.filter((code) => code.is_active).length,
      paused: searchedCodes.filter((code) => !code.is_active).length,
    }),
    [searchedCodes],
  );

  const visibleCodes = useMemo(() => {
    let list = searchedCodes;
    if (filter === "active") list = list.filter((code) => code.is_active);
    else if (filter === "paused") list = list.filter((code) => !code.is_active);

    const sorted = [...list];
    switch (sort) {
      case "scanned":
        sorted.sort(
          (a, b) =>
            b.scan_count - a.scan_count ||
            timestamp(b.created_at) - timestamp(a.created_at) ||
            a.name.localeCompare(b.name),
        );
        break;
      case "recent":
        sorted.sort(
          (a, b) =>
            timestamp(b.last_scan_at) - timestamp(a.last_scan_at) ||
            b.scan_count - a.scan_count ||
            timestamp(b.created_at) - timestamp(a.created_at),
        );
        break;
      case "alphabetical":
        sorted.sort(
          (a, b) =>
            a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true }) ||
            timestamp(b.created_at) - timestamp(a.created_at),
        );
        break;
      default:
        sorted.sort(
          (a, b) =>
            timestamp(b.created_at) - timestamp(a.created_at) || a.name.localeCompare(b.name),
        );
    }
    return sorted;
  }, [searchedCodes, filter, sort]);

  const totals = useMemo(
    () => ({
      codes: codes.length,
      scans: codes.reduce((sum, code) => sum + code.scan_count, 0),
      active: codes.filter((code) => code.is_active).length,
    }),
    [codes],
  );

  const trimmedQuery = query.trim();
  const isFiltered = trimmedQuery.length > 0 || filter !== "all";

  function clearFilters() {
    setQuery("");
    setFilter("all");
    searchRef.current?.focus();
  }

  const handleCreated = useCallback((qr: QrCodeRecord) => {
    setCodes((current) => [qr, ...current.filter((code) => code.id !== qr.id)]);
    // Make sure the new code is visible in the library once the dialog closes.
    setQuery("");
    setFilter("all");
    setSort("newest");
  }, []);

  const handleSaved = useCallback(
    (updated: QrCodeFields, designChanged: boolean) => {
      setCodes((current) =>
        current.map((code) => (code.id === updated.id ? { ...code, ...updated } : code)),
      );
      setEditingQr(null);
      notify(
        designChanged
          ? `“${updated.name}” was updated with a new design. Use the new QR code for any future prints.`
          : `“${updated.name}” was updated. Your printed QR code points to the new destination straight away.`,
      );
    },
    [notify],
  );

  async function handleToggle(qr: QrCodeRecord) {
    if (togglingId) return;
    setTogglingId(qr.id);
    try {
      const result = await setQrActive(qr.id, !qr.is_active);
      if (!result.ok) {
        if (result.code === "unauthorized") {
          handleSessionExpired();
          return;
        }
        notify(result.error, "error");
        if (result.code === "not_found") {
          setCodes((current) => current.filter((code) => code.id !== qr.id));
        }
        return;
      }
      const active = result.data.is_active;
      setCodes((current) =>
        current.map((code) => (code.id === qr.id ? { ...code, is_active: active } : code)),
      );
      notify(
        active
          ? `“${qr.name}” is active again — scans will reach your destination.`
          : `“${qr.name}” is paused. Scans will see the “code unavailable” page until you resume it.`,
      );
    } catch {
      notify("We couldn't update that QR code. Check your connection and try again.", "error");
    } finally {
      setTogglingId((current) => (current === qr.id ? null : current));
    }
  }

  async function handleConfirmDelete() {
    const target = deletingQr;
    if (!target) return;

    let result: Awaited<ReturnType<typeof deleteQr>>;
    try {
      result = await deleteQr(target.id);
    } catch {
      throw new Error("We couldn't reach the server. Check your connection and try again.");
    }

    if (!result.ok) {
      if (result.code === "unauthorized") {
        setDeletingQr(null);
        handleSessionExpired();
        return;
      }
      if (result.code === "not_found") {
        setCodes((current) => current.filter((code) => code.id !== target.id));
        setDeletingQr(null);
        notify("That QR code had already been deleted.", "info");
        return;
      }
      throw new Error(result.error);
    }

    setCodes((current) => current.filter((code) => code.id !== target.id));
    setDeletingQr(null);
    if (analyticsQr?.id === target.id) setAnalyticsQr(null);
    notify(`“${target.name}” was permanently deleted, along with its scan history.`);
  }

  return (
    <>
      <main id="main" className="shell flex-1 py-8 sm:py-10">
        {/* Page heading: one obvious primary action */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className={eyebrowClass}>Workspace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Your QR library
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted sm:text-[15px]">
              Create a code, print it once, and change where it goes whenever you need to. Real
              scans show up here automatically.
            </p>
          </div>
          <Button
            size="lg"
            className="shrink-0 self-start sm:self-auto"
            onClick={() => setCreateOpen(true)}
          >
            <Plus size={18} aria-hidden="true" />
            New QR code
          </Button>
        </div>

        {loadFailed ? (
          <div
            role="alert"
            className="mt-8 rounded-card border border-line bg-surface px-6 py-12 text-center shadow-card"
          >
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-danger-soft text-danger">
              <AlertCircle size={22} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-semibold tracking-tight text-ink">
              We couldn&apos;t load your QR library
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
              This is usually a temporary connection problem. Your QR codes and scan history are
              safe — try loading the page again.
            </p>
            <Button
              variant="secondary"
              className="mt-5"
              onClick={() => startRefresh(() => router.refresh())}
              disabled={isRefreshing}
            >
              <RefreshCw
                size={15}
                className={isRefreshing ? "animate-spin" : undefined}
                aria-hidden="true"
              />
              {isRefreshing ? "Reloading…" : "Try again"}
            </Button>
          </div>
        ) : codes.length === 0 ? (
          <EmptyLibrary onCreate={() => setCreateOpen(true)} />
        ) : (
          <>
            {/* Compact stats strip */}
            <dl
              aria-label="Library totals"
              className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-2 rounded-card border border-line bg-surface px-4 py-3 sm:px-5"
            >
              <div className="flex items-baseline gap-2">
                <dt className="text-[13px] text-muted">Total QR codes</dt>
                <dd className="text-lg font-semibold tabular-nums tracking-tight text-ink">
                  {formatNumber(totals.codes)}
                </dd>
              </div>
              <div className="flex items-baseline gap-2">
                <dt className="text-[13px] text-muted">Total scans</dt>
                <dd className="text-lg font-semibold tabular-nums tracking-tight text-ink">
                  {formatNumber(totals.scans)}
                </dd>
              </div>
              <div className="flex items-baseline gap-2">
                <dt className="text-[13px] text-muted">Active codes</dt>
                <dd className="text-lg font-semibold tabular-nums tracking-tight text-ink">
                  {formatNumber(totals.active)}
                </dd>
              </div>
            </dl>

            {/* Search, filter, sort */}
            <div className="mt-4 flex flex-col gap-3 rounded-card border border-line bg-surface p-3 sm:p-4 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <label htmlFor="qr-search" className="sr-only">
                  Search QR codes
                </label>
                <Search
                  size={17}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  ref={searchRef}
                  id="qr-search"
                  type="search"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Search by name or destination"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className={`${inputClass} pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden`}
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      searchRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/[.06] hover:text-ink"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div
                  role="group"
                  aria-label="Filter by status"
                  className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-paper p-1"
                >
                  {FILTERS.map((option) => {
                    const active = filter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFilter(option.value)}
                        className={`inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors ${
                          active
                            ? "bg-surface text-ink shadow-card"
                            : "text-muted hover:text-ink"
                        }`}
                      >
                        {option.label}
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
                            active ? "bg-ink text-paper" : "bg-ink/[.07] text-ink-soft"
                          }`}
                        >
                          {counts[option.value]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <label htmlFor="qr-sort" className="sr-only">
                    Sort QR codes
                  </label>
                  <select
                    id="qr-sort"
                    value={sort}
                    onChange={(event) => setSort(event.target.value as SortKey)}
                    className="h-11 w-full appearance-none rounded-xl border border-line-strong bg-surface pl-3.5 pr-9 text-sm font-medium text-ink transition-colors hover:border-ink/60 sm:w-48"
                  >
                    {SORTS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                  />
                </div>
              </div>
            </div>

            {/* Result summary */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <p role="status" aria-live="polite" className="text-[13px] text-muted">
                {isFiltered
                  ? `${pluralise(visibleCodes.length, "result")} of ${pluralise(codes.length, "QR code")}`
                  : pluralise(codes.length, "QR code")}
              </p>
              {isFiltered ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg px-1 text-[13px] font-medium text-accent hover:underline"
                >
                  Clear search &amp; filters
                </button>
              ) : null}
            </div>

            {/* Library */}
            {visibleCodes.length > 0 ? (
              <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visibleCodes.map((qr) => (
                  <QrCard
                    key={qr.id}
                    qr={qr}
                    publicUrl={buildPublicQrUrl(origin, qr.slug)}
                    now={now}
                    toggling={togglingId === qr.id}
                    onEdit={setEditingQr}
                    onAnalytics={setAnalyticsQr}
                    onToggle={(target) => void handleToggle(target)}
                    onDelete={setDeletingQr}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-3 rounded-card border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-line bg-paper text-muted">
                  <Search size={20} aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-lg font-semibold tracking-tight text-ink">
                  {trimmedQuery
                    ? `No QR codes match “${trimmedQuery}”`
                    : filter === "active"
                      ? "No active QR codes right now"
                      : "No paused QR codes right now"}
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
                  {trimmedQuery
                    ? "Try a shorter search term, or check the spelling. You can search by name or destination."
                    : filter === "active"
                      ? "Every code in your library is paused. Resume one from the All view whenever you're ready."
                      : "All of your QR codes are active and ready to scan."}
                </p>
                <Button variant="secondary" className="mt-5" onClick={clearFilters}>
                  Clear search &amp; filters
                </Button>
              </div>
            )}
          </>
        )}
      </main>

      {createOpen ? (
        <CreateQrDialog
          origin={origin}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
          onSessionExpired={handleSessionExpired}
        />
      ) : null}

      {editingQr ? (
        <EditQrDialog
          qr={editingQr}
          origin={origin}
          onClose={() => setEditingQr(null)}
          onSaved={handleSaved}
          onSessionExpired={handleSessionExpired}
        />
      ) : null}

      {analyticsQr ? (
        <AnalyticsDrawer
          qr={analyticsQr}
          onClose={() => setAnalyticsQr(null)}
          onSessionExpired={handleSessionExpired}
        />
      ) : null}

      <ConfirmDialog
        open={deletingQr !== null}
        title={deletingQr ? `Delete “${deletingQr.name}”?` : "Delete this QR code?"}
        confirmLabel="Delete permanently"
        busyLabel="Deleting…"
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingQr(null)}
      >
        <p>
          This permanently removes the QR code and all of its scan history. Anyone who scans a
          printed copy will see the &ldquo;code unavailable&rdquo; page instead of your destination.
        </p>
        <p className="mt-2 font-medium text-ink">This can&apos;t be undone.</p>
      </ConfirmDialog>
    </>
  );
}

function EmptyLibrary({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="mt-8 rounded-card border border-dashed border-line-strong bg-surface px-6 py-12 text-center sm:py-16">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-line bg-paper text-ink">
        <QrCode size={26} aria-hidden="true" />
      </span>
      <h2 className="mt-5 text-2xl font-semibold tracking-tight text-ink">
        Your library is ready for its first QR code
      </h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted sm:text-[15px]">
        Name it, paste a link and download a print-ready PNG or SVG. After it&apos;s printed, you
        can still change where it points.
      </p>
      <Button size="lg" className="mt-6" onClick={onCreate}>
        <Plus size={18} aria-hidden="true" />
        Create your first QR code
      </Button>

      <ol className="mx-auto mt-10 grid max-w-3xl gap-6 text-left sm:grid-cols-3 sm:gap-5">
        {EMPTY_STEPS.map((step, index) => (
          <li key={step.title} className="rounded-2xl border border-line bg-paper p-4">
            <span className="grid h-7 w-7 place-items-center rounded-full border border-line-strong bg-surface font-mono text-xs font-semibold text-ink">
              {index + 1}
            </span>
            <h3 className="mt-3 text-sm font-semibold text-ink">{step.title}</h3>
            <p className="mt-1.5 text-[13px] leading-5 text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
