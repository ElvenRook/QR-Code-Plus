import Link from "next/link";
import { ArrowRight, Menu } from "lucide-react";
import { Logo } from "@/components/logo";

const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#dynamic-vs-static", label: "Dynamic vs static" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

/** Marketing header. Mobile menu is a native <details> disclosure — no JavaScript required. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
      <div className="shell flex h-16 items-center justify-between gap-3">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-ink/[.05] hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            href="/login"
            className="hidden h-10 items-center rounded-xl px-3.5 text-sm font-medium text-ink-soft transition-colors hover:bg-ink/[.05] hover:text-ink sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/login?mode=signup"
            className="hidden h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-medium text-paper transition-colors hover:bg-ink-soft sm:inline-flex"
          >
            Start free
            <ArrowRight size={15} aria-hidden="true" />
          </Link>

          <details className="group relative lg:hidden">
            <summary
              aria-label="Menu"
              className="grid h-10 w-10 place-items-center rounded-xl border border-line-strong bg-surface text-ink transition-colors hover:bg-paper"
            >
              <Menu size={18} aria-hidden="true" />
            </summary>
            <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-line bg-surface p-2 shadow-lift">
              <nav aria-label="Mobile" className="flex flex-col">
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className="rounded-lg px-3 py-3 text-sm text-ink-soft hover:bg-paper hover:text-ink"
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
              <div className="mt-1 flex flex-col gap-2 border-t border-line p-2 pt-3">
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong text-sm font-medium text-ink hover:bg-paper"
                >
                  Sign in
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-ink text-sm font-medium text-paper hover:bg-ink-soft"
                >
                  Start free
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
