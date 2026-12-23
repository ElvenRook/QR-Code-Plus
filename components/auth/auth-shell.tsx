import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** Shared layout for sign-in, sign-up and password pages. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b border-line">
        <div className="shell flex h-16 items-center justify-between">
          <Logo />
          <Link
            href="/"
            className="rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-ink/[.05] hover:text-ink"
          >
            Back to home
          </Link>
        </div>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-5 py-10 sm:items-center sm:py-16">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <footer className="border-t border-line py-5 text-center text-xs text-muted">
        Dynamic QR codes · Print once. Change anything.
      </footer>
    </div>
  );
}
