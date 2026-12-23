# QR Studio — Pre-Implementation Audit

Audit of the original MVP (single-line files, 15 source files).

## 1. Bugs
- `@tailwindcss/postcss` is referenced in `postcss.config.mjs` but missing from `package.json` → fresh installs cannot compile CSS.
- Landing page and QR cards call async QR generation inside `useMemo` (side effect in render), with no cleanup/cancellation and no error state.
- After creating a QR, the dashboard only calls `router.refresh()`; `useState(initialCodes)` ignores the refreshed props, so the new QR does not appear until a full reload.
- Card "Save" writes the raw input value into local state instead of the normalised URL; failures in save/toggle/delete are swallowed (unhandled promise rejections, no feedback).
- Analytics modal uses `useMemo` for an async fetch: no loading/error/empty distinction, only 7 days of data, no totals, no countries, no chart, `any[]` typing.
- `app/r/[slug]` awaits the scan insert before redirecting (adds latency) and redirects to `/not-found` which is not a real 404 handler for `notFound()`.
- `createAdminClient` uses `require()` inside an ESM/TS module.
- Auth callback: no error handling, no `next` path validation (open redirect), login does not preserve `next`.

## 2. Security vulnerabilities
- **Open redirect** in `/auth/callback`: `next` can be an absolute URL (`https://evil.example`).
- **Stored unsafe URLs**: destination is validated on write, but never re-validated at redirect time; a malformed legacy row can crash or redirect unexpectedly.
- `validateHttpUrl` accepts URLs with embedded credentials (`https://user:pass@host`) and unbounded length; no max length, no control-character checks.
- `/api/qr` accepts arbitrary `fg_color`/`bg_color` strings — no hex format or contrast validation (unscannable QRs, bad data).
- Server Actions leak raw Supabase error messages (`error.message`) to clients and do not validate argument shapes (ID/boolean/URL) at runtime.
- Ownership checks rely entirely on RLS, and update/delete treat "0 rows affected" as success.
- No security headers (CSP, frame-ancestors, referrer policy, nosniff, HSTS).
- No rate limiting or bot filtering on scan recording → trivial analytics spam; no dedupe for reloads/link-preview bots.
- No `.gitignore` (risk of committing `.env.local`, `.next`, `node_modules`).
- No DB constraints on colour format, name length, destination protocol/length, referrer length; owner can update `slug` directly via PostgREST and break printed codes.

## 3. Architecture problems
- SEO/landing page is one giant `"use client"` file; dashboard is one 500-line client component; duplicated QR logic across 3 files (`lib/qr.ts` unused).
- Dashboard loads **every scan row** for the user and counts in JS → unbounded memory/latency; no aggregate query/RPC.
- Each QR card generates a 1024×1024 PNG data URL up front (heavy CPU/memory per card).
- Middleware file uses the legacy Next.js convention (Next 16 prefers `proxy.ts`) and only protects `/dashboard`.
- No typed contract between server actions and client; `any` used for analytics rows.
- Missing error/loading boundaries, no env validation, `NEXT_PUBLIC_APP_URL` fallback to localhost silently bakes wrong links into printed QRs.

## 4. UX problems
- No sign-out, no password reset, no account email shown, no resend-confirmation flow; signup success rendered like an error in red/neutral alert.
- No live QR preview or URL validation in the create flow; no design presets, no contrast guidance.
- Card actions: no confirmation UI for delete (native `confirm`), no copy feedback announcement, no error feedback, no rename, no sort/filter, no empty-state guidance.
- Analytics lacks total scans, today, this week, last scan, daily chart, countries, and an empty state.
- Landing page lacks dynamic-vs-static explanation, use cases, analytics preview, pricing structure, FAQ, mobile navigation, and real footer.
- QR downloads are unverified/fake-able on landing page; no static QR option.
- Paused/missing QR redirect lands on a bare page with no helpful context.

## 5. Missing functionality
- Sign out; forgot/reset password; rename QR; design studio presets + contrast check; search + filter + sort; analytics aggregation; PNG/SVG downloads from landing generator; static QR download; empty states; error/loading/not-found pages; settings-free account area minimal.

## 6. Performance problems
- Unbounded scans fetch; 1024px PNG generation per card; full-page client bundles including `qrcode` on the homepage; no debouncing of QR previews.

## 7. Accessibility problems
- Modals lack `role="dialog"`, focus trap, Escape handling, focus restore, scroll lock, and labelled close buttons.
- No visible focus styles; low-contrast zinc-600 text on near-black; tiny 10–11px text and sub-44px touch targets.
- Search input has no label; errors are not announced (`aria-live`); native `confirm`; no reduced-motion support; no skip link; "Copied" feedback not announced.

## 8. Production-readiness
- No tests, no security headers, no rate limiting, no `.gitignore`, no docs for schema upgrades, no error boundaries, no OG metadata, no viewport/theme metadata, no favicon.
- `scans` has no insert/update/delete grant hardening (RLS blocks, but grants are broad); index set is suboptimal (single-column indexes instead of `(qr_code_id, scanned_at desc)`).
- Service-role key usage is server-only (good) but env is not validated.

## Plan
Rebuild around: strict shared validators + colour/contrast engine, RPC-backed dashboard aggregates and analytics, server components by default with small client islands, accessible native-`<dialog>` modals/drawers, paper-and-ink design system with Instrument Sans/Serif, and an idempotent `supabase/schema.sql` (constraints, indexes, RLS, grants, hardened functions, immutability trigger).
