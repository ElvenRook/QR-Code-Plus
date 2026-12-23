"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home, RefreshCw } from "lucide-react";
import { LogoMark } from "@/components/logo";

/** Friendly error boundary for page-level failures. Raw errors are never shown. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="grid-paper flex min-h-dvh flex-col bg-paper">
      <main id="main" className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-[22px] border border-line bg-surface p-7 text-center shadow-card sm:p-10">
          <div className="flex justify-center">
            <LogoMark className="h-11 w-11" />
          </div>
          <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink">
            Something went wrong on our side.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-base leading-7 text-muted">
            Your QR codes are safe. This is usually temporary — try again, and if it keeps
            happening, come back in a few minutes.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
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
