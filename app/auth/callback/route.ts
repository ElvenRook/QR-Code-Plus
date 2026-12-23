import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { safeRedirectPath } from "@/lib/url";

/**
 * Handles Supabase email links (sign-up confirmation, magic links, password
 * recovery). Exchanges the PKCE code for a session and redirects only to a
 * safe, same-origin path.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const next = safeRedirectPath(url.searchParams.get("next"), "/dashboard");
  const code = url.searchParams.get("code");
  const authError = url.searchParams.get("error") ?? url.searchParams.get("error_description");

  const loginWithError = () => {
    const target = new URL("/login", origin);
    target.searchParams.set("error", "link");
    return NextResponse.redirect(target);
  };

  if (authError || !code) return loginWithError();

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return loginWithError();
  } catch (error) {
    console.error("Auth callback failed", error instanceof Error ? error.message : "unknown");
    return loginWithError();
  }

  return NextResponse.redirect(new URL(next, origin));
}
