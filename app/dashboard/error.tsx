"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home, RefreshCw } from "lucide-react";
import { Logo } from "@/components/logo";

/** Boundary for unexpected workspace failures. Never shows raw error details. */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b border-line">
        <div className="shell flex h-16 items-center">
          <Logo href="/dashboard" />
        </div>
      </header>

      <main id="main" className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-[22px] border border-line bg-surface p-7 text-center shadow-card sm:p-10">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            We couldn&apos;t load your workspace.
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted sm:text-base">
            This is usually temporary. Your QR codes, destinations and scan history are safe — try
            again, or head back to the homepage while we recover.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-paper transition-colors hover:bg-ink-soft"
            >
              <RefreshCw size={15} aria-hidden="true" />
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-paper"
            >
              <Home size={15} aria-hidden="true" />
              Back to home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
