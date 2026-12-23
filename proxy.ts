import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/url";

/**
 * Next.js 16 proxy (formerly middleware).
 *
 * - Generates a per-request CSP nonce and applies the Content-Security-Policy
 *   to both the request (so Next.js can nonce its own scripts) and the response.
 * - Refreshes the Supabase session on auth-related routes and guards /dashboard.
 */

const AUTH_PATHS = ["/dashboard", "/login", "/forgot-password", "/reset-password"];

function matchesPath(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

function buildCsp(nonce: string, isDev: boolean, isHttps: boolean): string {
  let supabaseSources = "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    try {
      const parsed = new URL(supabaseUrl);
      const wsScheme = parsed.protocol === "https:" ? "wss:" : "ws:";
      supabaseSources = ` ${parsed.origin} ${wsScheme}//${parsed.host}`;
    } catch {
      // Ignore malformed URL here; the Supabase clients report it clearly.
    }
  }

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${supabaseSources}${isDev ? " ws: wss:" : ""}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(isHttps && !isDev ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isDev = process.env.NODE_ENV !== "production";
  const isHttps =
    request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const csp = buildCsp(nonce, isDev, isHttps);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  // The public redirect route (/r/*) sets its own Referrer-Policy: no-referrer so
  // destinations never learn which QR code was scanned. Everything else gets the
  // standard policy here (headers in next.config.ts would override the route).
  const isRedirectEngine = pathname.startsWith("/r/");

  const passThrough = () => {
    const next = NextResponse.next({ request: { headers: requestHeaders } });
    next.headers.set("Content-Security-Policy", csp);
    if (!isRedirectEngine) {
      next.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    }
    return next;
  };

  let response = passThrough();

  if (!AUTH_PATHS.some((base) => matchesPath(pathname, base))) {
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return response;

  const supabase = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        // Keep the forwarded request headers in sync so Server Components see fresh cookies.
        requestHeaders.set(
          "cookie",
          request.cookies
            .getAll()
            .map((cookie) => `${cookie.name}=${cookie.value}`)
            .join("; "),
        );
        response = passThrough();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch (error) {
    console.error("Proxy: auth check failed", error instanceof Error ? error.message : "unknown");
  }

  const redirectWithSession = (target: URL) => {
    const redirectResponse = NextResponse.redirect(target);
    response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
    redirectResponse.headers.set("Content-Security-Policy", csp);
    redirectResponse.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    redirectResponse.headers.set("Cache-Control", "no-store");
    return redirectResponse;
  };

  if (matchesPath(pathname, "/dashboard") && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return redirectWithSession(loginUrl);
  }

  if (user && (pathname === "/login" || pathname === "/forgot-password")) {
    const destination = safeRedirectPath(request.nextUrl.searchParams.get("next"), "/dashboard");
    return redirectWithSession(new URL(destination, request.url));
  }

  if (pathname === "/reset-password" && !user) {
    const forgotUrl = request.nextUrl.clone();
    forgotUrl.pathname = "/forgot-password";
    forgotUrl.search = "";
    forgotUrl.searchParams.set("expired", "1");
    return redirectWithSession(forgotUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|woff|woff2)$).*)",
  ],
};
