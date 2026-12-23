import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase-server";
import { safeRedirectPath } from "@/lib/url";

export const metadata: Metadata = {
  title: "Sign in or create an account",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeRedirectPath(typeof params.next === "string" ? params.next : null, "/dashboard");
  const initialMode = params.mode === "signup" ? "signup" : "signin";
  const linkError = params.error === "link";
  const sessionExpired = params.error === "session";

  // Proxy already guards this route; this check covers direct renders too.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(next);

  return (
    <AuthShell>
      <AuthForm
        initialMode={initialMode}
        next={next}
        linkError={linkError}
        sessionExpired={sessionExpired}
      />
    </AuthShell>
  );
}
