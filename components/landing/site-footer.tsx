import Link from "next/link";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="shell grid gap-8 py-12 sm:grid-cols-[1fr_auto] sm:items-start">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm leading-6 text-muted">
            Dynamic QR codes for people who print things. Create once, change the destination
            whenever you need to, and see what happens next.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm sm:justify-items-end">
          <a href="#how-it-works" className="rounded py-1 text-ink-soft hover:text-ink">
            How it works
          </a>
          <Link href="/login" className="rounded py-1 text-ink-soft hover:text-ink">
            Sign in
          </Link>
          <a href="#dynamic-vs-static" className="rounded py-1 text-ink-soft hover:text-ink">
            Dynamic vs static
          </a>
          <Link href="/login?mode=signup" className="rounded py-1 text-ink-soft hover:text-ink">
            Create account
          </Link>
          <a href="#pricing" className="rounded py-1 text-ink-soft hover:text-ink">
            Pricing
          </a>
          <a href="#faq" className="rounded py-1 text-ink-soft hover:text-ink">
            FAQ
          </a>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="shell flex flex-col gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} QR Studio. Print once. Change anything.</span>
          <span>No cookies for analytics. No raw IP addresses stored.</span>
        </div>
      </div>
    </footer>
  );
}
