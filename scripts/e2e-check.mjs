/**
 * End-to-end smoke check for QR Studio.
 *
 * Runs against a live app (default http://localhost:3000) and the Supabase
 * project configured in .env.local. It creates two throwaway confirmed users,
 * exercises auth, creation validation, redirects, scan recording (device,
 * country, referrer, bot filtering, dedupe), analytics RPCs, RLS isolation,
 * server actions over HTTP and cleanup — then deletes everything it created.
 *
 * Usage:
 *   1. Start Supabase (local stack or your own project) and apply supabase/schema.sql
 *   2. npm run build && npm run start   (or npm run dev)
 *   3. node scripts/e2e-check.mjs
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local (only used for setup,
 * cleanup and read-back verification).
 */
import { readFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const APP = process.env.E2E_APP_URL || "http://localhost:3000";
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
    }),
);
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !ANON || !SERVICE) {
  console.error("Missing Supabase env values in .env.local");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL ${name}${detail ? ` — ${String(detail).slice(0, 400)}` : ""}`);
  }
}
function section(title) {
  console.log(`\n== ${title} ==`);
}

async function http(path, { method = "GET", headers = {}, body, cookie } = {}) {
  const h = new Headers(headers);
  if (cookie) h.set("cookie", cookie);
  const response = await fetch(`${APP}${path}`, { method, headers: h, body, redirect: "manual" });
  const text = await response.text();
  return { status: response.status, headers: response.headers, text };
}

async function rest(path, { method = "GET", token = ANON, body, headers = {} } = {}) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, json, text };
}

function scriptsHaveNonce(html, nonce) {
  const tags = [...html.matchAll(/<script[^>]*>/g)].map((match) => match[0]);
  return { count: tags.length, all: tags.length > 0 && tags.every((tag) => tag.includes(`nonce="${nonce}"`)) };
}

function cspNonce(headers) {
  return /'nonce-([a-f0-9]+)'/.exec(headers.get("content-security-policy") || "")?.[1] || "";
}

// Server-action manifest written by `next build`.
let actionManifest = {};
try {
  actionManifest = JSON.parse(
    readFileSync(new URL("../.next/server/server-reference-manifest.json", import.meta.url), "utf8"),
  ).node;
} catch {
  console.log("(server-reference-manifest not found — skipping server action checks)");
}
function actionId(exportedName) {
  for (const [id, entry] of Object.entries(actionManifest || {})) {
    if (entry.exportedName === exportedName) return id;
  }
  return null;
}

function parseFlight(text) {
  const objects = [];
  for (const line of text.split("\n")) {
    const match = /^[0-9a-z]+:(\{.*\}|\[.*\])$/.exec(line.trim());
    if (!match) continue;
    try {
      objects.push(JSON.parse(match[1]));
    } catch {
      // Not plain JSON (could contain references) — ignore.
    }
  }
  return objects;
}

async function callAction(name, args, cookie) {
  const id = actionId(name);
  if (!id) return { status: 0, text: "missing action id", result: null, headers: new Headers() };
  const response = await fetch(`${APP}/dashboard`, {
    method: "POST",
    headers: {
      cookie,
      "Next-Action": id,
      Accept: "text/x-component",
      "Content-Type": "text/plain;charset=UTF-8",
      Origin: APP,
    },
    body: JSON.stringify(args),
    redirect: "manual",
  });
  const text = await response.text();
  const result = parseFlight(text).find((item) => item && typeof item === "object" && "ok" in item) || null;
  return { status: response.status, text, result, headers: response.headers };
}

async function createUser(label) {
  const admin = createClient(SUPABASE_URL, SERVICE, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const email = `e2e-${label}-${Date.now()}-${Math.floor(Math.random() * 1e5)}@example.test`;
  const password = `E2e-${Math.random().toString(36).slice(2)}-Pass!9`;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw new Error(`createUser: ${error.message}`);

  const cookies = new Map();
  const ssr = createServerClient(SUPABASE_URL, ANON, {
    cookies: {
      getAll: () => [...cookies.entries()].map(([name, value]) => ({ name, value })),
      setAll: (list) =>
        list.forEach(({ name, value }) => {
          if (value) cookies.set(name, value);
          else cookies.delete(name);
        }),
    },
  });
  const { data: signed, error: signInError } = await ssr.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`signIn: ${signInError.message}`);

  return {
    admin,
    userId: created.user.id,
    email,
    accessToken: signed.session.access_token,
    cookie: [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; "),
    authCookieName: [...cookies.keys()].find((name) => name.includes("-auth-token")) || "",
  };
}

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const BOT_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";
const SERVICE_HEADERS = { Authorization: `Bearer ${SERVICE}`, apikey: SERVICE };

async function serviceSelect(path) {
  const response = await fetch(`${SUPABASE_URL}${path}`, { headers: SERVICE_HEADERS });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, json, text };
}

async function main() {
  console.log(`QR Studio E2E check → app: ${APP} · Supabase: ${SUPABASE_URL}`);

  // ------------------------------------------------------------------ public
  section("Public pages, security headers & CSP nonces");
  const home = await http("/");
  check("landing page responds 200", home.status === 200, home.status);
  const csp = home.headers.get("content-security-policy") || "";
  check(
    "CSP has default-src 'self', nonce + strict-dynamic, frame-ancestors 'none'",
    csp.includes("default-src 'self'") &&
      csp.includes("'strict-dynamic'") &&
      csp.includes("frame-ancestors 'none'") &&
      csp.includes("object-src 'none'"),
  );
  check("CSP allows Supabase origin in connect-src", csp.includes(SUPABASE_URL));
  check(
    "security headers present",
    home.headers.get("x-content-type-options") === "nosniff" &&
      home.headers.get("x-frame-options") === "DENY" &&
      home.headers.get("referrer-policy") === "strict-origin-when-cross-origin" &&
      (home.headers.get("permissions-policy") || "").includes("camera=()"),
  );
  check("x-powered-by is removed", home.headers.get("x-powered-by") === null);
  const homeNonce = cspNonce(home.headers);
  const homeScripts = scriptsHaveNonce(home.text, homeNonce);
  check(
    `every landing <script> carries the CSP nonce (${homeScripts.count} scripts)`,
    homeNonce.length > 0 && homeScripts.all,
  );
  check(
    "landing includes the promise and live generator",
    home.text.includes("Print once.") &&
      home.text.includes("Change anything.") &&
      home.text.includes("Measure every scan.") &&
      home.text.includes("Live QR generator"),
  );

  const unavailable = await http("/unavailable");
  const unavailableScripts = scriptsHaveNonce(unavailable.text, cspNonce(unavailable.headers));
  check(
    "unavailable page 200, nonced scripts, friendly copy",
    unavailable.status === 200 && unavailableScripts.all && unavailable.text.includes("isn&#x27;t available right now"),
  );

  const loginPage = await http("/login");
  check(
    "login page 200 with nonced scripts",
    loginPage.status === 200 && scriptsHaveNonce(loginPage.text, cspNonce(loginPage.headers)).all,
  );
  const evilNext = await http("/login?next=https%3A%2F%2Fevil.example%2Fsteal");
  // Next embeds the RSC payload with escaped quotes, so accept both spellings.
  const hasDashboardNext =
    evilNext.text.includes('"next":"/dashboard"') || evilNext.text.includes('\\"next\\":\\"/dashboard');
  const hasExternalNext =
    evilNext.text.includes('"next":"https') || evilNext.text.includes('\\"next\\":\\"https');
  check(
    "login page ignores an external next URL and falls back to /dashboard",
    evilNext.status === 200 && hasDashboardNext && !hasExternalNext,
  );

  const missing = await http("/does-not-exist");
  check(
    "unknown path returns 404 with nonced scripts",
    missing.status === 404 && scriptsHaveNonce(missing.text, cspNonce(missing.headers)).all,
  );

  const guard = await http("/dashboard");
  check(
    "unauthenticated /dashboard redirects to login",
    guard.status === 307 && guard.headers.get("location") === "/login?next=%2Fdashboard",
    `${guard.status} ${guard.headers.get("location")}`,
  );

  const callbackFail = await http("/auth/callback?next=//evil.example");
  check(
    "auth callback without a code redirects to login with a generic error",
    callbackFail.status === 307 &&
      (callbackFail.headers.get("location") || "").endsWith("/login?error=link"),
    `${callbackFail.status} ${callbackFail.headers.get("location")}`,
  );

  // -------------------------------------------------------------------- auth
  section("Accounts, session cookies & dashboard");
  const userA = await createUser("a");
  const userB = await createUser("b");
  const cleanupQrIds = [];

  const dashA0 = await http("/dashboard", { cookie: userA.cookie });
  check(
    "signed-in dashboard renders empty library",
    dashA0.status === 200 &&
      dashA0.text.includes("Your QR library") &&
      dashA0.text.includes("Your library is ready for its first QR code") &&
      scriptsHaveNonce(dashA0.text, cspNonce(dashA0.headers)).all,
  );
  check("dashboard hides the stats strip while empty", !dashA0.text.includes("Total QR codes"));
  check("dashboard never leaks the service role key", !dashA0.text.includes(SERVICE));

  const tamperedCookie = userA.cookie
    .split("; ")
    .map((pair) => `${pair.split("=")[0]}=not-a-real-session`)
    .join("; ");
  const tamperedApi = await http("/api/qr", {
    method: "POST",
    cookie: tamperedCookie,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "x", destination_url: "https://example.com" }),
  });
  check("tampered session gets 401 from /api/qr", tamperedApi.status === 401, `${tamperedApi.status} ${tamperedApi.text}`);
  const tamperedDash = await http("/dashboard", { cookie: tamperedCookie });
  check(
    "tampered session is redirected away from /dashboard",
    tamperedDash.status === 307 && (tamperedDash.headers.get("location") || "").startsWith("/login"),
    `${tamperedDash.status} ${tamperedDash.headers.get("location")}`,
  );

  // ------------------------------------------------------------------ create
  section("Create API validation");
  const postQr = (body, cookie = userA.cookie, headers = {}) =>
    http("/api/qr", {
      method: "POST",
      cookie,
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });

  const validBody = {
    name: "E2E Menu",
    destination_url: "https://example.com/menu?v=1",
    fg_color: "#1c1917",
    bg_color: "#ffffff",
    slug: "E2eSl1",
  };

  const anonCreate = await postQr(validBody, "");
  check("creating without a session is rejected (401)", anonCreate.status === 401, anonCreate.status);

  for (const [label, destination] of [
    ["javascript: URL", "javascript:alert(1)"],
    ["data: URL", "data:text/html,<script>alert(1)</script>"],
    ["file: URL", "file:///C:/Windows/win.ini"],
    ["embedded credentials", "https://user:pass@example.com/x"],
    ["malformed URL", "not a url at all"],
  ]) {
    const response = await postQr({ ...validBody, destination_url: destination });
    check(`create rejects ${label} (400)`, response.status === 400, `${response.status} ${response.text}`);
  }
  const lowContrast = await postQr({ ...validBody, fg_color: "#8a8a8a", bg_color: "#9a9a9a" });
  check("create blocks insufficient contrast (400)", lowContrast.status === 400, `${lowContrast.status} ${lowContrast.text}`);
  const emptyName = await postQr({ ...validBody, name: "   " });
  check("create rejects an empty name (400)", emptyName.status === 400, emptyName.status);
  const badJson = await postQr("{not json");
  check("create rejects malformed JSON (400)", badJson.status === 400, badJson.status);
  const wrongType = await http("/api/qr", {
    method: "POST",
    cookie: userA.cookie,
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(validBody),
  });
  check("create rejects a non-JSON content type (415)", wrongType.status === 415, wrongType.status);

  const created = await postQr(validBody);
  const createdJson = (() => {
    try {
      return JSON.parse(created.text);
    } catch {
      return {};
    }
  })();
  const qr = createdJson.qr;
  check(
    "valid QR creation returns 201 with the suggested slug",
    created.status === 201 && qr && qr.slug === "E2eSl1" && qr.is_active === true && qr.scan_count === 0 && qr.last_scan_at === null,
    `${created.status} ${created.text}`,
  );
  check(
    "created QR normalises destination and keeps colours",
    qr && qr.destination_url === "https://example.com/menu?v=1" && qr.fg_color === "#1c1917" && qr.bg_color === "#ffffff",
  );
  if (qr?.id) cleanupQrIds.push(qr.id);

  const fallbackSlug = await postQr({ ...validBody, name: "E2E bad slug", slug: "abc" });
  const fallbackQr = (() => {
    try {
      return JSON.parse(fallbackSlug.text).qr;
    } catch {
      return null;
    }
  })();
  check(
    "invalid suggested slug is ignored and a fresh 6-char slug is generated",
    fallbackSlug.status === 201 && fallbackQr && /^[A-Za-z0-9_-]{6}$/.test(fallbackQr.slug),
    `${fallbackSlug.status} ${fallbackSlug.text}`,
  );
  if (fallbackQr?.id) cleanupQrIds.push(fallbackQr.id);

  const collision = await postQr({ ...validBody, name: "E2E collision", destination_url: "https://example.org/second" });
  const collisionQr = (() => {
    try {
      return JSON.parse(collision.text).qr;
    } catch {
      return null;
    }
  })();
  check(
    "duplicate slug falls back to a different slug (201)",
    collision.status === 201 && collisionQr && collisionQr.slug !== "E2eSl1" && /^[A-Za-z0-9_-]{6}$/.test(collisionQr.slug),
    `${collision.status} ${collision.text}`,
  );
  if (collisionQr?.id) cleanupQrIds.push(collisionQr.id);

  const dashA1 = await http("/dashboard", { cookie: userA.cookie });
  check(
    "dashboard lists created QR codes with stats strip",
    dashA1.text.includes("E2E Menu") &&
      dashA1.text.includes("/r/E2eSl1") &&
      dashA1.text.includes("Total QR codes") &&
      dashA1.text.includes("Total scans") &&
      dashA1.text.includes("Active codes"),
  );
  check("dashboard marks the visitor as signed in", dashA1.text.includes(userA.email));
  const dashB = await http("/dashboard", { cookie: userB.cookie });
  check(
    "another user's dashboard does not list these QR codes",
    dashB.status === 200 && !dashB.text.includes("E2E Menu") && !dashB.text.includes("/r/E2eSl1"),
  );

  // ---------------------------------------------------------------- redirect
  section("Redirect engine, scan recording & bot filtering");
  if (!qr?.id) {
    check("aborting redirect tests because creation failed", false);
  } else {
    const scanUrl = (headers, slug = "E2eSl1") => http(`/r/${slug}`, { headers });

    const first = await scanUrl({
      "user-agent": IPHONE_UA,
      referer: "https://news.example.com/article?utm=1",
      "x-vercel-ip-country": "GB",
      "x-forwarded-for": "203.0.113.10",
    });
    check(
      "active QR returns 302 to the destination",
      first.status === 302 && first.headers.get("location") === "https://example.com/menu?v=1",
      `${first.status} ${first.headers.get("location")}`,
    );
    check(
      "redirect forbids caching and referrer leakage",
      (first.headers.get("cache-control") || "").includes("no-store") &&
        first.headers.get("pragma") === "no-cache" &&
        first.headers.get("referrer-policy") === "no-referrer" &&
        first.headers.get("x-robots-tag") === "noindex, nofollow",
    );
    check("redirect body exposes no private metadata", !first.text.includes("E2E Menu") && !first.text.includes(qr.id) && !first.text.includes("example.com/menu"));

    await scanUrl({
      "user-agent": IPHONE_UA,
      "x-vercel-ip-country": "GB",
      "x-forwarded-for": "203.0.113.10",
    });
    await sleep(1800);
    const scans1 = await serviceSelect(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=*&order=scanned_at.asc`);
    check(
      "first genuine scan is recorded once; immediate repeat is deduped",
      Array.isArray(scans1.json) && scans1.json.length === 1,
      scans1.text.slice(0, 300),
    );
    const scanRow = scans1.json?.[0] || {};
    check(
      "scan stores device, country and referrer but no raw IP column",
      scanRow.device_type === "Mobile" &&
        scanRow.country === "GB" &&
        scanRow.referrer === "https://news.example.com/article?utm=1" &&
        !("ip" in scanRow) &&
        !scans1.text.includes("203.0.113.10"),
      scans1.text.slice(0, 300),
    );
    const noIpColumn = await serviceSelect(`/rest/v1/scans?select=ip&limit=1`);
    check("scans table has no ip column at all", noIpColumn.status >= 400, `${noIpColumn.status} ${noIpColumn.text}`);

    const second = await scanUrl({
      "user-agent": DESKTOP_UA,
      "x-forwarded-for": "203.0.113.20",
      "x-vercel-ip-country": "US",
    });
    check("second scan redirects with 302", second.status === 302 && second.headers.get("location") === "https://example.com/menu?v=1");
    await sleep(1800);
    const scans2 = await serviceSelect(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=*&order=scanned_at.asc`);
    const desktopScan = (scans2.json || []).find((row) => row.device_type === "Desktop");
    check(
      "second distinct scan is recorded with Desktop / US / no referrer",
      Array.isArray(scans2.json) && scans2.json.length === 2 && desktopScan && desktopScan.country === "US" && desktopScan.referrer === null,
      scans2.text.slice(0, 400),
    );

    const bot = await scanUrl({
      "user-agent": BOT_UA,
      "x-forwarded-for": "203.0.113.30",
      "x-vercel-ip-country": "DE",
    });
    await sleep(1800);
    const scans3 = await serviceSelect(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=id`);
    check(
      "bots still get redirected but are not counted",
      bot.status === 302 && bot.headers.get("location") === "https://example.com/menu?v=1" && Array.isArray(scans3.json) && scans3.json.length === 2,
      `bot=${bot.status} scans=${scans3.json?.length}`,
    );

    const noCountry = await scanUrl({
      "user-agent": "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      "x-forwarded-for": "203.0.113.40",
    });
    await sleep(1800);
    const scans4 = await serviceSelect(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=*&order=scanned_at.asc`);
    const tabletScan = (scans4.json || []).find((row) => row.device_type === "Tablet");
    check(
      "tablet is detected and missing country header stores Unknown",
      noCountry.status === 302 && tabletScan && tabletScan.country === "Unknown",
      scans4.text.slice(0, 400),
    );

    const unknownSlug = await http("/r/Zz9Zz9", { headers: { "user-agent": IPHONE_UA } });
    check(
      "unknown slug redirects to the friendly unavailable page",
      unknownSlug.status === 302 && unknownSlug.headers.get("location") === `${APP}/unavailable`,
      `${unknownSlug.status} ${unknownSlug.headers.get("location")}`,
    );
    const badSlug = await http("/r/x", { headers: { "user-agent": IPHONE_UA } });
    check(
      "malformed slug redirects to the friendly unavailable page",
      badSlug.status === 302 && badSlug.headers.get("location") === `${APP}/unavailable`,
    );
    const pausedRedirectForNow = unknownSlug.headers.get("cache-control") || "";
    check("unavailable redirects are not cached", pausedRedirectForNow.includes("no-store"));

    // ------------------------------------------------------------ analytics
    section("Dashboard aggregates, analytics RPC & RLS isolation");
    const statsA = await rest("/rest/v1/rpc/get_qr_codes_with_stats", {
      method: "POST",
      token: userA.accessToken,
      body: {},
    });
    const statsRow = Array.isArray(statsA.json) ? statsA.json.find((row) => row.id === qr.id) : null;
    check(
      "get_qr_codes_with_stats returns the QR with 3 scans and a last scan time",
      statsA.status === 200 && statsRow && Number(statsRow.scan_count) === 3 && Boolean(statsRow.last_scan_at),
      `${statsA.status} ${statsA.text.slice(0, 300)}`,
    );

    const analyticsA = await rest("/rest/v1/rpc/get_qr_analytics", {
      method: "POST",
      token: userA.accessToken,
      body: { p_qr_code_id: qr.id, p_tz: "Europe/London" },
    });
    const a = analyticsA.json;
    const dailyTotal = Array.isArray(a?.daily) ? a.daily.reduce((sum, day) => sum + Number(day.count), 0) : -1;
    const devices = Object.fromEntries((a?.devices || []).map((item) => [item.device, Number(item.count)]));
    const countries = Object.fromEntries((a?.countries || []).map((item) => [item.country, Number(item.count)]));
    check(
      "get_qr_analytics returns totals of 3 for the owner",
      analyticsA.status === 200 && a && a.totalScans === 3 && a.scansToday === 3 && a.scansThisWeek === 3 && Boolean(a.lastScanAt),
      analyticsA.text.slice(0, 400),
    );
    check(
      "analytics device breakdown is Mobile 1 · Desktop 1 · Tablet 1",
      devices.Mobile === 1 && devices.Desktop === 1 && devices.Tablet === 1,
      JSON.stringify(devices),
    );
    check(
      "analytics country breakdown is GB 1 · US 1 · Unknown 1",
      countries.GB === 1 && countries.US === 1 && countries.Unknown === 1,
      JSON.stringify(countries),
    );
    check(
      "analytics daily series covers 7 days ending today, summing to 3",
      Array.isArray(a?.daily) && a.daily.length === 7 && dailyTotal === 3 && a.daily[6].date === a.today && a.daily[6].count === 3,
      JSON.stringify(a?.daily),
    );
    check("analytics echoes the requested timezone", a?.timezone === "Europe/London", a?.timezone);

    const analyticsBadTz = await rest("/rest/v1/rpc/get_qr_analytics", {
      method: "POST",
      token: userA.accessToken,
      body: { p_qr_code_id: qr.id, p_tz: "Not/A_Real_Zone" },
    });
    check("invalid timezone falls back to UTC", analyticsBadTz.status === 200 && analyticsBadTz.json?.timezone === "UTC", analyticsBadTz.text.slice(0, 200));

    const analyticsRandom = await rest("/rest/v1/rpc/get_qr_analytics", {
      method: "POST",
      token: userA.accessToken,
      body: { p_qr_code_id: "00000000-0000-4000-8000-000000000000", p_tz: "UTC" },
    });
    check("analytics for a non-existent QR returns null", analyticsRandom.status === 200 && analyticsRandom.json === null, analyticsRandom.text.slice(0, 120));

    const analyticsB = await rest("/rest/v1/rpc/get_qr_analytics", {
      method: "POST",
      token: userB.accessToken,
      body: { p_qr_code_id: qr.id, p_tz: "UTC" },
    });
    check("another user gets null analytics for this QR", analyticsB.status === 200 && analyticsB.json === null, analyticsB.text.slice(0, 120));

    const statsB = await rest("/rest/v1/rpc/get_qr_codes_with_stats", { method: "POST", token: userB.accessToken, body: {} });
    check("another user's stats RPC returns no rows", statsB.status === 200 && Array.isArray(statsB.json) && statsB.json.length === 0, statsB.text.slice(0, 120));

    const bSelect = await rest(`/rest/v1/qr_codes?id=eq.${qr.id}&select=*`, { token: userB.accessToken });
    check("RLS: user B cannot select user A's QR row", bSelect.status === 200 && Array.isArray(bSelect.json) && bSelect.json.length === 0, bSelect.text.slice(0, 160));

    const bPatch = await rest(`/rest/v1/qr_codes?id=eq.${qr.id}`, {
      method: "PATCH",
      token: userB.accessToken,
      body: { name: "Hacked by B", is_active: false },
      headers: { Prefer: "return=representation" },
    });
    const afterPatch = await serviceSelect(`/rest/v1/qr_codes?id=eq.${qr.id}&select=name,is_active`);
    check(
      "RLS: user B cannot update user A's QR row",
      bPatch.status < 300 && Array.isArray(bPatch.json) && bPatch.json.length === 0 && afterPatch.json?.[0]?.name === "E2E Menu" && afterPatch.json?.[0]?.is_active === true,
      `status=${bPatch.status} body=${bPatch.text.slice(0, 160)}`,
    );

    const bDelete = await rest(`/rest/v1/qr_codes?id=eq.${qr.id}`, {
      method: "DELETE",
      token: userB.accessToken,
      headers: { Prefer: "return=representation" },
    });
    const afterDelete = await serviceSelect(`/rest/v1/qr_codes?id=eq.${qr.id}&select=id`);
    check(
      "RLS: user B cannot delete user A's QR row",
      bDelete.status < 300 && (!Array.isArray(bDelete.json) || bDelete.json.length === 0) && Array.isArray(afterDelete.json) && afterDelete.json.length === 1,
      `status=${bDelete.status} body=${bDelete.text.slice(0, 160)}`,
    );

    const bScans = await rest(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=*`, { token: userB.accessToken });
    check("RLS: user B cannot read scans for user A's QR", bScans.status === 200 && Array.isArray(bScans.json) && bScans.json.length === 0, bScans.text.slice(0, 160));

    const bScanInsert = await rest("/rest/v1/scans", {
      method: "POST",
      token: userB.accessToken,
      body: { qr_code_id: qr.id, device_type: "Mobile", country: "GB", referrer: null },
    });
    const scansAfterB = await serviceSelect(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=id`);
    check(
      "RLS: authenticated clients cannot insert scans directly",
      bScanInsert.status >= 400 && Array.isArray(scansAfterB.json) && scansAfterB.json.length === 3,
      `${bScanInsert.status} ${bScanInsert.text.slice(0, 160)}`,
    );

    const anonSelect = await rest("/rest/v1/qr_codes?select=id,name");
    check("anon cannot read QR codes", anonSelect.status >= 400 || (Array.isArray(anonSelect.json) && anonSelect.json.length === 0), `${anonSelect.status} ${anonSelect.text.slice(0, 120)}`);
    const anonScans = await rest("/rest/v1/scans?select=id");
    check("anon cannot read scans", anonScans.status >= 400 || (Array.isArray(anonScans.json) && anonScans.json.length === 0), `${anonScans.status} ${anonScans.text.slice(0, 120)}`);
    const anonScanInsert = await rest("/rest/v1/scans", {
      method: "POST",
      body: { qr_code_id: qr.id, device_type: "Mobile", country: "GB", referrer: null },
    });
    check("anon cannot insert scans", anonScanInsert.status >= 400, `${anonScanInsert.status} ${anonScanInsert.text.slice(0, 120)}`);
    const anonStats = await rest("/rest/v1/rpc/get_qr_codes_with_stats", { method: "POST", body: {} });
    check("anon cannot execute get_qr_codes_with_stats", anonStats.status >= 400, `${anonStats.status} ${anonStats.text.slice(0, 120)}`);
    const anonAnalytics = await rest("/rest/v1/rpc/get_qr_analytics", {
      method: "POST",
      body: { p_qr_code_id: qr.id, p_tz: "UTC" },
    });
    check("anon cannot execute get_qr_analytics", anonAnalytics.status >= 400, `${anonAnalytics.status} ${anonAnalytics.text.slice(0, 120)}`);

    // -------------------------------------------------------- server actions
    if (!actionId("getQrAnalytics")) {
      console.log("  (skipping server action checks — action manifest unavailable)");
    } else {
      section("Server actions over HTTP (update, pause, delete, ownership)");
      const analyticAction = await callAction("getQrAnalytics", [qr.id, "Europe/London"], userA.cookie);
      check(
        "getQrAnalytics action returns ok with 3 scans",
        analyticAction.status === 200 && analyticAction.result?.ok === true && analyticAction.result?.data?.totalScans === 3,
        `${analyticAction.status} ${analyticAction.text.slice(0, 240)}`,
      );

      const pauseAction = await callAction("setQrActive", [qr.id, false], userA.cookie);
      check(
        "setQrActive(false) pauses the QR code",
        pauseAction.status === 200 && pauseAction.result?.ok === true && pauseAction.result?.data?.is_active === false,
        `${pauseAction.status} ${pauseAction.text.slice(0, 240)}`,
      );
      const pausedHit = await scanUrl({
        "user-agent": DESKTOP_UA,
        "x-forwarded-for": "203.0.113.50",
        "x-vercel-ip-country": "FR",
      });
      check(
        "paused QR redirects to the unavailable page",
        pausedHit.status === 302 && pausedHit.headers.get("location") === `${APP}/unavailable`,
        `${pausedHit.status} ${pausedHit.headers.get("location")}`,
      );
      await sleep(1500);
      const scansPaused = await serviceSelect(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=id`);
      check("scans on a paused QR are not recorded", Array.isArray(scansPaused.json) && scansPaused.json.length === 3, scansPaused.json?.length);

      const bPause = await callAction("setQrActive", [qr.id, true], userB.cookie);
      check("user B cannot pause/resume user A's QR via action", bPause.result?.ok === false && bPause.result?.code === "not_found", `${bPause.status} ${bPause.text.slice(0, 240)}`);

      const resumeAction = await callAction("setQrActive", [qr.id, true], userA.cookie);
      check("setQrActive(true) resumes the QR code", resumeAction.result?.ok === true && resumeAction.result?.data?.is_active === true, `${resumeAction.status} ${resumeAction.text.slice(0, 240)}`);

      const badUpdate = await callAction(
        "updateQr",
        [{ id: qr.id, name: "E2E Menu", destinationUrl: "javascript:alert(1)", fgColor: "#1c1917", bgColor: "#ffffff" }],
        userA.cookie,
      );
      check("updateQr rejects a javascript: destination", badUpdate.result?.ok === false && badUpdate.result?.code === "validation", `${badUpdate.status} ${badUpdate.text.slice(0, 240)}`);

      const lowContrastUpdate = await callAction(
        "updateQr",
        [{ id: qr.id, name: "E2E Menu", destinationUrl: "https://example.com/x", fgColor: "#8a8a8a", bgColor: "#9a9a9a" }],
        userA.cookie,
      );
      check("updateQr blocks insufficient contrast", lowContrastUpdate.result?.ok === false && lowContrastUpdate.result?.code === "validation", `${lowContrastUpdate.status} ${lowContrastUpdate.text.slice(0, 240)}`);

      const bUpdate = await callAction(
        "updateQr",
        [{ id: qr.id, name: "Hijacked", destinationUrl: "https://evil.example/", fgColor: "#000000", bgColor: "#ffffff" }],
        userB.cookie,
      );
      check("user B cannot update user A's QR via action", bUpdate.result?.ok === false && bUpdate.result?.code === "not_found", `${bUpdate.status} ${bUpdate.text.slice(0, 240)}`);

      const goodUpdate = await callAction(
        "updateQr",
        [{ id: qr.id, name: "E2E Menu Updated", destinationUrl: "https://example.com/winter-menu", fgColor: "#ffffff", bgColor: "#0b1220" }],
        userA.cookie,
      );
      check(
        "updateQr changes name, destination and colours (warning-level design allowed)",
        goodUpdate.result?.ok === true &&
          goodUpdate.result?.data?.name === "E2E Menu Updated" &&
          goodUpdate.result?.data?.destination_url === "https://example.com/winter-menu" &&
          goodUpdate.result?.data?.fg_color === "#ffffff" &&
          goodUpdate.result?.data?.bg_color === "#0b1220" &&
          goodUpdate.result?.data?.slug === "E2eSl1",
        `${goodUpdate.status} ${goodUpdate.text.slice(0, 240)}`,
      );

      const afterUpdateHit = await scanUrl({
        "user-agent": IPHONE_UA,
        "x-forwarded-for": "203.0.113.60",
        "x-vercel-ip-country": "CA",
      });
      check(
        "printed slug now forwards to the updated destination",
        afterUpdateHit.status === 302 && afterUpdateHit.headers.get("location") === "https://example.com/winter-menu",
        `${afterUpdateHit.status} ${afterUpdateHit.headers.get("location")}`,
      );
      await sleep(1800);
      const scansAfterUpdate = await serviceSelect(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=*&order=scanned_at.asc`);
      const caScan = (scansAfterUpdate.json || []).find((row) => row.country === "CA");
      check("the new scan after update is recorded (4 total)", Array.isArray(scansAfterUpdate.json) && scansAfterUpdate.json.length === 4 && caScan?.device_type === "Mobile", scansAfterUpdate.text.slice(0, 200));

      const dashA2 = await http("/dashboard", { cookie: userA.cookie });
      check(
        "dashboard reflects the updated name and destination",
        dashA2.text.includes("E2E Menu Updated") && dashA2.text.includes("example.com/winter-menu"),
      );

      const bDeleteAction = await callAction("deleteQr", [qr.id], userB.cookie);
      check("user B cannot delete user A's QR via action", bDeleteAction.result?.ok === false && bDeleteAction.result?.code === "not_found", `${bDeleteAction.status} ${bDeleteAction.text.slice(0, 240)}`);

      if (collisionQr?.id) {
        const delCollision = await callAction("deleteQr", [collisionQr.id], userA.cookie);
        check("deleteQr removes the collision test QR", delCollision.result?.ok === true && delCollision.result?.data?.id === collisionQr.id, `${delCollision.status} ${delCollision.text.slice(0, 240)}`);
        const deletedHit = await scanUrl({ "user-agent": IPHONE_UA, "x-forwarded-for": "203.0.113.70" }, collisionQr.slug);
        check("deleted QR redirects to the unavailable page", deletedHit.status === 302 && deletedHit.headers.get("location") === `${APP}/unavailable`);
        const idx = cleanupQrIds.indexOf(collisionQr.id);
        if (idx >= 0) cleanupQrIds.splice(idx, 1);
      }

      const delMain = await callAction("deleteQr", [qr.id], userA.cookie);
      check("deleteQr removes the main test QR and its scans", delMain.result?.ok === true, `${delMain.status} ${delMain.text.slice(0, 240)}`);
      if (delMain.result?.ok === true) {
        const idx = cleanupQrIds.indexOf(qr.id);
        if (idx >= 0) cleanupQrIds.splice(idx, 1);
      }
      const scansGone = await serviceSelect(`/rest/v1/scans?qr_code_id=eq.${qr.id}&select=id`);
      check("deleting a QR cascades to its scans", Array.isArray(scansGone.json) && scansGone.json.length === 0, scansGone.text.slice(0, 120));
      const goneHit = await scanUrl({ "user-agent": IPHONE_UA, "x-forwarded-for": "203.0.113.80" });
      check("deleted slug redirects to the unavailable page", goneHit.status === 302 && goneHit.headers.get("location") === `${APP}/unavailable`);
      const analyticsGone = await callAction("getQrAnalytics", [qr.id, "UTC"], userA.cookie);
      check("analytics action returns not_found after deletion", analyticsGone.result?.ok === false && analyticsGone.result?.code === "not_found", `${analyticsGone.status} ${analyticsGone.text.slice(0, 240)}`);

      const signOutAction = await callAction("signOut", [], userA.cookie);
      // When called as a server action (Next-Action header), Next.js answers 200
      // with `x-action-redirect: /login;push` for the client router to follow.
      check(
        "signOut action redirects to /login and clears auth cookies",
        signOutAction.status === 200 &&
          (signOutAction.headers.get("x-action-redirect") || "").startsWith("/login") &&
          (signOutAction.headers.get("set-cookie") || "").includes("Max-Age=0"),
        `${signOutAction.status} x-action-redirect=${signOutAction.headers.get("x-action-redirect")} set-cookie=${(signOutAction.headers.get("set-cookie") || "").slice(0, 60)}`,
      );
    }
  }

  // ---------------------------------------------------------------- cleanup
  section("Cleanup");
  for (const id of cleanupQrIds) {
    await fetch(`${SUPABASE_URL}/rest/v1/qr_codes?id=eq.${id}`, { method: "DELETE", headers: SERVICE_HEADERS });
  }
  for (const user of [userA, userB]) {
    try {
      await user.admin.auth.admin.deleteUser(user.userId);
    } catch {
      // Best effort.
    }
  }
  const leftovers = await serviceSelect(`/rest/v1/qr_codes?user_id=eq.${userA.userId}&select=id`);
  check("test data cleaned up", Array.isArray(leftovers.json) && leftovers.json.length === 0, leftovers.text.slice(0, 120));

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.log("Failures:\n" + failures.map((name) => ` - ${name}`).join("\n"));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("\nE2E script crashed:", error);
  process.exitCode = 1;
});
