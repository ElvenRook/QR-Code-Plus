# QR Studio

**Print once. Change anything. Measure every scan.**

A production-oriented Dynamic & Static QR code workspace built with Next.js (App Router), TypeScript, Tailwind CSS v4 and Supabase.

Every QR code created in the workspace encodes a short link on your own domain (`https://your-domain/r/abc123`), never the final destination. That means printed codes keep working when a menu, offer or landing page changes, and every scan is measured along the way.

> New here? `SETUP.md` walks through Supabase, environment variables, running the app and the end-to-end check.

---

## What you can do

| Area | Capabilities |
| --- | --- |
| **Landing page** | Premium marketing page with a free, no-account live **static** QR generator (PNG 1024 × 1024 + SVG), plain-English explanation of dynamic codes, use cases, an illustrative (clearly labelled) analytics preview, pricing-ready tiers, FAQ and CTAs. |
| **Accounts** | Email/password sign up, sign in, email confirmation callback, forgot password, reset password, sign out, session refresh, protected workspace, graceful expired-session handling. |
| **Workspace** | Compact totals strip (total codes, total scans, active codes), search by name/destination, status filter (All / Active / Paused), sort (Newest, Most scanned, Recently scanned, A–Z), and a card grid with live QR preview, destination, public link + copy, scan count, last activity, edit, analytics, pause/resume, delete. |
| **Create** | Name + destination URL validated immediately on the client and again on the server. Live preview of the actual dynamic code while you type. Optional colours via four presets (Classic, Midnight, Soft, High Contrast) or custom pickers. Insufficient contrast is blocked; risky designs (below 4.5:1 or inverted colours) show a warning. |
| **Edit** | Change name, destination or colours at any time without reprinting. Changing colours requires an explicit confirmation, because existing prints still show the old design. |
| **Downloads** | Real client-side exports built from the saved QR configuration: **PNG 1024 × 1024** and **vector SVG**, error correction `Q`, 4-module quiet zone. |
| **Analytics** | Per-code drawer loaded lazily on open: total scans, scans today, scans this week, last scan, 7-day daily chart, device breakdown and country breakdown (when the host provides trusted country headers). Honest empty state when there are no scans yet. |
| **Public redirect** | `/r/[slug]` looks up the code, verifies it is active, records a privacy-conscious scan, then responds with `302` and `no-store` headers. Missing, malformed, paused or deleted codes redirect to a polished `/unavailable` page. |
| **SEO & sharing** | Per-page metadata with canonical URL, Open Graph + Twitter cards with branded 1200 × 630 artwork and alt text, JSON-LD structured data (Organization, WebSite, WebApplication, FAQPage) built from the page copy, `robots.txt`, `sitemap.xml`, SVG favicon + Apple touch icon, and `noindex` on private/utility pages. |

## How the dynamic redirect works

1. A dynamic QR encodes `https://<app>/r/<slug>` — the slug is generated automatically; you never manage it.
2. When someone scans, the route handler looks up the slug, checks the code is active, and re-validates the stored destination (only `http`/`https`).
3. A scan record is queued with `after()` so the visitor is redirected immediately. Recording is skipped for bots/link previewers, deduplicated for 12 seconds per visitor/code, and rate-limited.
4. Device type comes from the User-Agent; country comes **only** from trusted edge headers (`x-vercel-ip-country`, `cf-ipcountry`); referrer is normalised. No raw IP address is stored, logged or sent anywhere — only an in-memory one-way hash is used for dedupe/rate limiting.
5. The redirect is `302` with `Cache-Control: no-store`, `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow`.

## Security model

- **RLS on every table.** `qr_codes` and `scans` are readable only by the owning authenticated user (`auth.uid() = user_id`). Updates and deletes are scoped to the owner. Scans are never inserted by clients; only the server writes them.
- **Aggregates via `SECURITY DEFINER` RPCs** (`get_qr_codes_with_stats`, `get_qr_analytics`) pinned to `search_path = ''`. They filter by `auth.uid()` internally and are executable only by `authenticated`, not `anon`. `get_qr_analytics` returns `null` for codes you do not own.
- **Service-role key is server-only.** It lives in `SUPABASE_SERVICE_ROLE_KEY` (no `NEXT_PUBLIC_` prefix) and is used only by the redirect route, plus the optional end-to-end check script. It is never sent to the browser.
- **URL validation client + server.** Only `http:`/`https:` URLs without embedded credentials, control characters or unsafe protocols (`javascript:`, `data:`, `file:`, `vbscript:`, `blob:`, …) are accepted. Stored destinations are re-validated on every redirect, so it can never become an open redirect.
- **Auth checks use `getUser()`**, not a decoded cookie alone. Mutating server actions verify ownership and validate every input (`uuid`, boolean, URL, colours, name).
- **Rate limits & quotas.** Code creation is limited per user (20/min) with a 250-code account quota; the redirect engine rate-limits and dedupes scans.
- **Headers & CSP.** Per-request nonce-based CSP with `'strict-dynamic'`, `frame-ancestors 'none'`, `object-src 'none'`; `X-Frame-Options: DENY`, `nosniff`, strict `Referrer-Policy` (`no-referrer` on `/r/*`), `Permissions-Policy`, HSTS in production; `X-Powered-By` removed.
- **Error hygiene.** Users see friendly messages; raw database errors are only logged server-side with error codes, never returned.
- **Open-redirect protection on auth flows** via `safeRedirectPath` (same-origin paths only).
- **XSS.** React escaping everywhere; the only `dangerouslySetInnerHTML` is the JSON-LD block built from static page copy with `<` escaped; CSP blocks injected scripts.

See `AUDIT.md` for the original MVP audit.

## Tech stack

- Next.js 16 (App Router, Server Components by default, `proxy.ts`, Server Actions) + React 19
- TypeScript (strict), Tailwind CSS v4 (design tokens in `app/globals.css`)
- Supabase (Postgres, Auth, RLS, RPC) via `@supabase/ssr` and `@supabase/supabase-js`
- `qrcode` (client-side PNG/SVG generation), `lucide-react` (icons), `nanoid` (slugs)
- Fonts: Instrument Sans + Instrument Serif via `next/font/google`

## Project map

```
app/
  page.tsx                 Landing page (hero, live static generator, dynamic vs static, how it works, use cases, pricing, FAQ, JSON-LD)
  r/[slug]/route.ts        Public redirect engine + scan recording
  api/qr/route.ts          Authenticated create endpoint
  auth/callback/route.ts   Email link / OAuth code exchange
  dashboard/               Protected workspace, Server Actions, loading & error boundaries
  login/, forgot-password/, reset-password/, unavailable/
  robots.ts, sitemap.ts    Crawler rules and public URL index (built from NEXT_PUBLIC_APP_URL)
  opengraph-image.png, twitter-image.png (+ .alt.txt), icon.svg, apple-icon.png
  error.tsx, global-error.tsx, not-found.tsx, layout.tsx, globals.css
components/
  landing/                 Header, live generator, analytics preview, footer
  dashboard/               DashboardClient, QrCard, Create/Edit dialogs, AnalyticsDrawer
  qr/                      QrPreview, DesignStudio
  auth/                    AuthShell, AuthForm, Forgot/Reset forms
  ui/                      Button, Modal (native <dialog>), ConfirmDialog, ToastProvider, styles
lib/
  site.ts (SEO constants + public origin)
  validation.ts, url.ts, color.ts, scan.ts, device.ts, rate-limit.ts, records.ts,
  format.ts, auth-errors.ts, qr-client.ts, supabase-server.ts, supabase-browser.ts,
  hooks.ts, slug.ts, types.ts, *.test.ts
proxy.ts                   CSP nonce, session refresh, /dashboard guard, logged-in redirects
supabase/schema.sql        Idempotent schema: tables, indexes, triggers, RLS, RPCs, grants
scripts/e2e-check.mjs      Live end-to-end verification (see SETUP.md)
```

## Commands

Run from the `qr-saas/` folder:

```bash
npm install
npm run dev          # local development (http://localhost:3000)
npm run build        # production build
npm run start        # serve the production build
npm run typecheck    # TypeScript, no emit
npm run lint         # ESLint
npm test             # unit tests (Node 24+ native TS)
npm run e2e          # live end-to-end check — needs Supabase + a running app
```

`npm test` uses Node's native TypeScript type-stripping (`node --test "lib/**/*.test.ts"`), so Node 24 (or a recent 22.6+ with type stripping) is required for tests; the app itself builds on Node 20+.

## Known limits / production checklist

- **Rate limits are in-memory per server instance.** They are a solid baseline for a single process, but for multi-instance/serverless deployments add a shared limiter (e.g. Upstash Redis) and a WAF/CDN bot filter in front of `/r/*`.
- **Country data** is only available when the app runs behind an edge that sets `x-vercel-ip-country` or `cf-ipcountry` (Vercel or Cloudflare). Otherwise scans are recorded as `Unknown`; the analytics drawer says so.
- **Scan recording relies on `after()`** from `next/server`; deploy to a Node.js runtime that supports it (Vercel does). Purely static/edge-only hosting is not supported by this route.
- **Pricing tiers** are shown as "Free available" and "Studio / Business — Planned, coming soon". No payment provider is wired up.
- **Landing generator** produces static QR codes (the destination is encoded directly). Saving, editing and analytics require an account and create dynamic codes.
- **Email delivery** (confirmation and password reset) uses Supabase Auth's built-in email. Configure custom SMTP in Supabase for production.
- **No CI pipeline is included**; run `typecheck`, `lint`, `test`, `build` and `e2e` before deploying.
- **SEO URLs are baked at build time.** `NEXT_PUBLIC_APP_URL` is inlined by Next.js, so set it to your final HTTPS origin in the hosting environment before `npm run build`. Canonical links, Open Graph/Twitter URLs, `robots.txt` and `sitemap.xml` all derive from it. After deploying, submit `https://your-domain.com/sitemap.xml` in Google Search Console.
- **Only the public landing page is indexable.** `/dashboard`, `/api/*`, `/auth/*`, `/r/*`, password pages and `/unavailable` are disallowed in `robots.txt` and/or send `noindex`; `/r/[slug]` also sends `X-Robots-Tag: noindex, nofollow`.

Full setup and deployment notes: [`SETUP.md`](./SETUP.md).
