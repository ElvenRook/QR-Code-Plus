import { Logo } from "@/components/logo";

/** Instant loading skeleton while the workspace query runs. */
export default function DashboardLoading() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b border-line">
        <div className="shell flex h-16 items-center justify-between">
          <Logo href="/dashboard" />
          <span className="h-10 w-24 animate-pulse rounded-xl bg-paper-deep" aria-hidden="true" />
        </div>
      </header>

      <main id="main" className="shell flex-1 py-8 sm:py-10">
        <p role="status" className="sr-only">
          Loading your QR library…
        </p>
        <div aria-hidden="true" className="animate-pulse">
          <div className="h-3 w-24 rounded bg-paper-deep" />
          <div className="mt-3 h-9 w-64 max-w-full rounded-lg bg-paper-deep" />
          <div className="mt-3 h-4 w-full max-w-lg rounded bg-paper-deep" />

          <div className="mt-7 flex flex-wrap gap-x-8 gap-y-2 rounded-card border border-line bg-surface px-4 py-3.5 sm:px-5">
            <div className="h-5 w-28 rounded bg-paper-deep" />
            <div className="h-5 w-24 rounded bg-paper-deep" />
            <div className="h-5 w-24 rounded bg-paper-deep" />
          </div>

          <div className="mt-4 h-[68px] rounded-card border border-line bg-surface" />

          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="rounded-card border border-line bg-surface p-5"
              >
                <div className="flex gap-4">
                  <div className="h-[88px] w-[88px] shrink-0 rounded-xl bg-paper-deep" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-3/4 rounded bg-paper-deep" />
                    <div className="h-3.5 w-1/2 rounded bg-paper-deep" />
                    <div className="h-3.5 w-2/3 rounded bg-paper-deep" />
                  </div>
                </div>
                <div className="mt-4 h-11 rounded-xl bg-paper-deep" />
                <div className="mt-4 h-10 rounded-xl bg-paper-deep/70" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
