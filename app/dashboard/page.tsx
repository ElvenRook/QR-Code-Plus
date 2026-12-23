import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { ToastProvider } from "@/components/ui/toast";
import { getAppOrigin } from "@/lib/app-url";
import { parseQrCodeRecord } from "@/lib/records";
import { createClient } from "@/lib/supabase-server";
import type { QrCodeRecord } from "@/lib/types";
import { signOut } from "./actions";

export const metadata: Metadata = {
  title: "Your QR library",
  robots: { index: false, follow: false },
};

/**
 * Workspace page. Auth is checked with getUser() (never getSession alone) and
 * all data is fetched through the user-scoped client, so RLS applies.
 */
export default async function DashboardPage() {
  const supabase = await createClient();

  let user = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) redirect("/login?next=/dashboard");
    user = data.user;
  } catch (error) {
    // redirect() throws a special Next.js error — let it through untouched.
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("Dashboard: auth check failed", error instanceof Error ? error.message : "unknown");
    redirect("/login?next=/dashboard");
  }

  let codes: QrCodeRecord[] = [];
  let loadFailed = false;
  try {
    // Aggregates (scan count + last scan) are computed in Postgres in one round trip.
    const { data, error } = await supabase.rpc("get_qr_codes_with_stats");
    if (error) {
      console.error("Dashboard: failed to load QR codes", error.code, error.message);
      loadFailed = true;
    } else if (Array.isArray(data)) {
      codes = data
        .map(parseQrCodeRecord)
        .filter((code): code is QrCodeRecord => code !== null);
    }
  } catch (error) {
    console.error("Dashboard: unexpected error", error instanceof Error ? error.message : "unknown");
    loadFailed = true;
  }

  const origin = await getAppOrigin();
  const email = user.email ?? "Signed in";

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <div className="shell flex h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Logo href="/dashboard" />
            <span className="hidden rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted md:inline">
              Workspace
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href="/"
              className="hidden h-10 items-center rounded-xl px-3 text-sm text-ink-soft transition-colors hover:bg-ink/[.05] hover:text-ink sm:inline-flex"
            >
              Homepage
            </Link>
            <span
              className="hidden max-w-[200px] truncate text-sm text-muted lg:inline"
              title={email}
            >
              {email}
            </span>
            <form action={signOut}>
              <Button type="submit" variant="secondary" size="sm">
                <LogOut size={15} aria-hidden="true" />
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <ToastProvider>
        <DashboardClient initialCodes={codes} origin={origin} loadFailed={loadFailed} />
      </ToastProvider>

      <footer className="border-t border-line py-5">
        <div className="shell flex flex-col gap-1 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>QR Studio · Print once. Change anything. Measure every scan.</span>
          <span>Tip: download a fresh PNG or SVG any time your design changes.</span>
        </div>
      </footer>
    </div>
  );
}
