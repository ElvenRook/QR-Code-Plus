# QR Studio — Setup

Everything below is run from the `qr-saas/` folder unless stated otherwise.

## 1. Requirements

- **Node.js 20+** to build and run the app (Node **24+** is recommended; the unit tests use Node's native TypeScript type-stripping).
- A Supabase project (hosted) **or** Docker Desktop for the local Supabase stack.
- Optional for the end-to-end script: `docker` (only used to apply the schema locally) and `curl`/PowerShell.

```bash
npm install
```

## 2. Database

The single source of truth is [`supabase/schema.sql`](./supabase/schema.sql). It is **idempotent** — safe to re-run after updates. It creates:

- `qr_codes` and `scans` tables, constraints, indexes and the `updated_at` trigger
- Row Level Security policies (owner-only read/write on QR codes, owner-only read on scans, no client inserts on scans)
- `get_qr_codes_with_stats()` and `get_qr_analytics(p_qr_code_id, p_tz)` RPCs for dashboard aggregates
- Explicit grants for `authenticated` / `service_role`, with `anon` revoked

### Option A — Hosted Supabase (recommended for production)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it.
3. Note your project URL, anon (publishable) key and service-role key from **Project Settings → API**.

### Option B — Local Supabase stack

The repo contains `supabase/config.jsonc` (project id `qr-saas`, API on `127.0.0.1:54321`, DB on `54322`, Studio on `54323`, Mailpit on `54324`).

```bash
npx --yes supabase@latest start
```

Get the local keys with `npx --yes supabase@latest status` (or keep the demo values already in `.env.local`). Apply the schema with either:

- **Supabase Studio** (`http://127.0.0.1:54323`) → SQL Editor → paste `supabase/schema.sql` → Run, or
- **psql inside the DB container** (PowerShell):

```powershell
Get-Content -Raw .\supabase\schema.sql | docker exec -i supabase_db_qr-saas psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

Local Supabase disables email confirmation and uses a minimum password length of 6; the app's own forms enforce 8 characters. Inspect confirmation/reset emails in Mailpit at `http://127.0.0.1:54324`.

Stop the stack with `npx --yes supabase@latest stop`.

## 3. Environment variables

Copy `.env.example` to `.env.local` (a working local-development `.env.local` is already present; replace the values for production).

| Variable | Where it is used | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + server Supabase clients; CSP `connect-src` | Project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + server Supabase clients | Safe for the browser; protected by RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Public redirect route (`/r/[slug]`), `npm run e2e` | **Server only.** Never prefix with `NEXT_PUBLIC_`. Never commit `.env.local`. |
| `NEXT_PUBLIC_APP_URL` | Public origin for QR codes (`/r/<slug>`), link redirects, canonical URLs, Open Graph/Twitter URLs, `robots.txt` and `sitemap.xml` | No trailing slash. `NEXT_PUBLIC_*` values are inlined at build time, so set this to your HTTPS domain **before running `npm run build`** (and before printing codes). |

## 4. Supabase Auth settings

In **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:3000` for local development, or `https://your-domain.com` in production.
- **Redirect URLs**: add `http://localhost:3000/auth/callback` (local) and `https://your-domain.com/auth/callback` (production). The app uses `/auth/callback?next=…` for sign-up confirmation, magic links and password-reset emails (`next=/reset-password`).
- Enable **Email** provider (email + password). For production, configure custom SMTP under **Authentication → SMTP Settings** so confirmation and reset emails come from your domain.

The local stack already allows localhost callbacks in `supabase/config.jsonc`.

## 5. Run the app

```bash
# development
npm run dev
# open http://localhost:3000

# production build locally
npm run build
npm run start
```

If port 3000 is in use, set another port for dev with `npm run dev -- -p 3001` (or `$env:PORT=3001; npm run start` in PowerShell).

### First run in the browser

1. Open `http://localhost:3000` — try the landing-page generator (no account needed, static QR).
2. Go to `/login?mode=signup`, create an account, and confirm the email if confirmations are enabled.
3. In the workspace, choose **New QR code**, enter a name and an `https://` destination, then download the PNG/SVG.
4. Scan it (or open the printed short link `/r/<slug>` directly in a browser). The destination opens; a scan appears in **Analytics** after a moment.
5. Edit the destination and scan again — the same printed code now forwards to the new URL. **Pause** to send scans to `/unavailable`.

## 6. Automated verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Live end-to-end check

`scripts/e2e-check.mjs` exercises the running app and Supabase over real HTTP:

- public pages, CSP nonces, security headers, auth redirects
- two throwaway confirmed users and their sessions
- create validation (auth, bad protocols, credentials, contrast, malformed JSON/content type, slug collisions)
- redirect behaviour (302, `no-store`, `Referrer-Policy: no-referrer`, no private metadata in the body)
- scan recording (device, country, referrer, bots skipped, 12s dedupe, paused/deleted codes redirect to `/unavailable` and are not counted)
- RLS isolation between two users (select/update/delete/scan read/scan insert, anonymous access, RPC execution)
- Server Actions over HTTP (update, pause/resume, delete, ownership checks, sign out)

With Supabase running, the schema applied, and the app running (`npm run build && npm run start`, or `npm run dev` on port 3000):

```bash
npm run e2e
```

It reads `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from `.env.local`, and deletes the users and QR codes it creates. Server Action checks read the action IDs from `.next/server/server-reference-manifest.json`, so run it against a build (`next build` + `next start`) for full coverage. To point it at another app URL use `E2E_APP_URL` (PowerShell: `$env:E2E_APP_URL="http://localhost:3001"; npm run e2e`). Do not run it against production data.

### Re-applying the schema

`supabase/schema.sql` is idempotent; re-run it in the SQL Editor (or with the `psql` command above) whenever it changes. At the end it issues `notify pgrst, 'reload schema'` so the REST API picks up new functions immediately.

## 7. Production checklist

- [ ] Apply `supabase/schema.sql` to the production Supabase project.
- [ ] Set the four environment variables in your hosting provider; mark `SUPABASE_SERVICE_ROLE_KEY` as a secret. Do **not** create a `NEXT_PUBLIC_` variant of it.
- [ ] Set `NEXT_PUBLIC_APP_URL` to your final HTTPS origin (no trailing slash) **before building** (`NEXT_PUBLIC_*` values are inlined at build time) and before printing any QR codes. Changing it later means new codes point to the new domain; already-printed codes keep pointing to the old one.
- [ ] After deploying, submit `https://your-domain.com/sitemap.xml` in Google Search Console and test the home page with the Rich Results Test (Organization, WebApplication and FAQ structured data).
- [ ] Configure Supabase Auth Site URL + Redirect URLs (`https://your-domain.com/auth/callback`) and SMTP.
- [ ] Deploy on a Node.js runtime that supports `next/server`'s `after()` (e.g. Vercel) — scan inserts are queued with `after()` after the redirect response.
- [ ] Confirm security headers in production: CSP includes your Supabase origin in `connect-src`, `/r/*` sends `Referrer-Policy: no-referrer`, and HSTS is present behind HTTPS.
- [ ] Add a shared rate limiter (e.g. Upstash Redis) and/or a WAF rule for `/r/*` if you run multiple instances — the built-in limiter is in-memory per process.
- [ ] Country analytics require trusted edge headers (`x-vercel-ip-country` on Vercel or `cf-ipcountry` on Cloudflare). Without them scans are stored as `Unknown`.
- [ ] Review Supabase backups/retention. Deleting a QR code permanently deletes its scan history (via `on delete cascade`).
- [ ] Pricing tiers other than Free are intentionally labelled "Planned / coming soon"; integrate a billing provider before enabling paid plans.

## 8. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| "We couldn't load your QR library" after signing in | Supabase unreachable, wrong env keys, or `schema.sql` not applied. Check the server logs; the UI never shows raw database errors. |
| `get_qr_codes_with_stats` / `get_qr_analytics` not found (404 from REST) | Schema not applied, or PostgREST cache not reloaded. Re-run `schema.sql` (it ends with `notify pgrst, 'reload schema'`). |
| Sign-up / reset emails not arriving locally | Open Mailpit at `http://127.0.0.1:54324`. |
| Redirect goes to `/unavailable` for a freshly created code | The code is paused/deleted, the slug is wrong, or `NEXT_PUBLIC_APP_URL` does not match the origin printed in the QR code. |
| Scans do not appear immediately | Recording runs after the response, and repeat scans from the same visitor/device within 12 seconds are deduplicated; bots/previewers are not counted. Reload the dashboard or analytics. |
| Scans show country `Unknown` | The host did not send `x-vercel-ip-country` / `cf-ipcountry` (normal for local development). |
| Pages render without styles or scripts after deploy | `NEXT_PUBLIC_SUPABASE_URL` malformed (breaks CSP), or a proxy/CDN stripped the per-request CSP nonce. Check the `Content-Security-Policy` header. |
| `npm test` fails with unknown file extension `.ts` | Node is too old for native type-stripping; use Node 24+ (or 22.6+ with type stripping enabled). |

---

For an overview of features, architecture and the security model, see [`README.md`](./README.md). The original MVP findings are recorded in [`AUDIT.md`](./AUDIT.md).
