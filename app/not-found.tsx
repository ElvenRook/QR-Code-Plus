import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LogoMark } from "@/components/logo";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="grid-paper flex min-h-dvh flex-col bg-paper">
      <main id="main" className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-[22px] border border-line bg-surface p-7 text-center shadow-card sm:p-10">
          <div className="flex justify-center">
            <LogoMark className="h-11 w-11" />
          </div>
          <p className="mt-6 font-mono text-xs font-medium uppercase tracking-[0.2em] text-accent">
            Error 404
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            We couldn&apos;t find that page.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-base leading-7 text-muted">
            The page may have moved, or the address might be mistyped. Your QR codes are safe — head
            back to the homepage or open your workspace.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-paper transition-colors hover:bg-ink-soft"
            >
              Back to home
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-paper"
            >
              Open workspace
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
