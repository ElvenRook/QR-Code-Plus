import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Link2Off } from "lucide-react";
import { LogoMark } from "@/components/logo";

export const metadata: Metadata = {
  title: "This QR code isn't available",
  robots: { index: false, follow: false },
};

/**
 * Friendly landing page for paused, deleted or unknown dynamic QR codes.
 * Deliberately generic: visitors learn nothing about the code's owner or history.
 */
export default function UnavailablePage() {
  return (
    <div className="grid-paper flex min-h-dvh flex-col bg-paper">
      <main id="main" className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-[22px] border border-line bg-surface p-7 text-center shadow-card sm:p-10">
          <div className="flex justify-center">
            <LogoMark className="h-11 w-11" />
          </div>
          <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink-soft">
            <Link2Off size={14} aria-hidden="true" />
            Code unavailable
          </span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            This QR code isn&apos;t available right now.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-base leading-7 text-muted">
            The code you scanned may have been paused by its owner, replaced, or the link may be
            incomplete. If someone handed you this code, let them know it isn&apos;t working yet.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-paper transition-colors hover:bg-ink-soft"
            >
              Go to QR Studio
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <p className="mt-8 border-t border-line pt-5 text-sm text-muted">
            Is this your QR code?{" "}
            <Link href="/login" className="rounded font-medium text-accent hover:underline">
              Sign in to check its status
            </Link>
            .
          </p>
        </div>
      </main>
      <footer className="pb-6 text-center text-xs text-muted">
        QR Studio · Print once. Change anything.
      </footer>
    </div>
  );
}
