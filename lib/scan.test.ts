import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { deviceType, isLikelyBot } from "./device.ts";
import { clientIpFromHeaders, countryFromHeaders, normaliseReferrer } from "./scan.ts";
import { FixedWindowLimiter, RecentKeySet } from "./rate-limit.ts";
import {
  countryLabel,
  formatDayLabel,
  formatNumber,
  formatPercent,
  formatRelativeTime,
  parseCalendarDate,
  pluralise,
  retrySeconds,
} from "./format.ts";

describe("device detection", () => {
  it("classifies common user agents", () => {
    assert.equal(deviceType("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148"), "Mobile");
    assert.equal(deviceType("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36"), "Mobile");
    assert.equal(deviceType("Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 Safari/537.36"), "Tablet");
    assert.equal(deviceType("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), "Tablet");
    assert.equal(deviceType("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"), "Desktop");
    assert.equal(deviceType(""), "Unknown");
  });

  it("flags bots, previewers and empty user agents", () => {
    assert.equal(isLikelyBot(""), true);
    assert.equal(isLikelyBot("facebookexternalhit/1.1"), true);
    assert.equal(isLikelyBot("WhatsApp/2.23"), true);
    assert.equal(isLikelyBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
    assert.equal(isLikelyBot("curl/8.4.0"), true);
    assert.equal(isLikelyBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148"), false);
  });
});

describe("scan metadata", () => {
  it("reads country only from trusted edge headers", () => {
    assert.equal(countryFromHeaders(new Headers({ "x-vercel-ip-country": "gb" })), "GB");
    assert.equal(countryFromHeaders(new Headers({ "cf-ipcountry": "DE" })), "DE");
    assert.equal(countryFromHeaders(new Headers({ "x-vercel-ip-country": "XX" })), "Unknown");
    assert.equal(countryFromHeaders(new Headers({ "x-vercel-ip-country": "T1" })), "Unknown");
    assert.equal(countryFromHeaders(new Headers({ "x-vercel-ip-country": "United Kingdom" })), "Unknown");
    assert.equal(countryFromHeaders(new Headers({ "x-country": "FR" })), "Unknown");
  });

  it("prefers edge IP headers", () => {
    assert.equal(clientIpFromHeaders(new Headers({ "cf-connecting-ip": "203.0.113.5" })), "203.0.113.5");
    assert.equal(clientIpFromHeaders(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" })), "203.0.113.5");
    assert.equal(clientIpFromHeaders(new Headers()), "");
  });

  it("sanitises referrers", () => {
    assert.equal(normaliseReferrer("https://example.com/page"), "https://example.com/page");
    assert.equal(normaliseReferrer("javascript:alert(1)"), null);
    assert.equal(normaliseReferrer("https://user:pass@example.com"), null);
    assert.equal(normaliseReferrer(""), null);
    assert.equal(normaliseReferrer(null), null);
    assert.ok((normaliseReferrer(`https://example.com/${"a".repeat(900)}`) ?? "").length <= 500);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit per window and then blocks", () => {
    const limiter = new FixedWindowLimiter(2, 1000);
    assert.equal(limiter.consume("a", 0).allowed, true);
    assert.equal(limiter.consume("a", 100).allowed, true);
    const blocked = limiter.consume("a", 200);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfterMs, 800);
    assert.equal(limiter.consume("b", 200).allowed, true);
    assert.equal(limiter.consume("a", 1000).allowed, true);
  });

  it("deduplicates recent keys until the TTL expires", () => {
    const recent = new RecentKeySet(1000);
    assert.equal(recent.hasRecently("k", 0), false);
    assert.equal(recent.hasRecently("k", 500), true);
    assert.equal(recent.hasRecently("k", 1000), false);
    assert.equal(recent.hasRecently("other", 1000), false);
  });
});

describe("formatting", () => {
  it("formats numbers", () => {
    assert.equal(formatNumber(1234567), "1,234,567");
    assert.equal(pluralise(1, "scan"), "1 scan");
    assert.equal(pluralise(2, "scan"), "2 scans");
    assert.equal(formatPercent(1, 4), "25%");
    assert.equal(formatPercent(1, 3), "33%");
    assert.equal(formatPercent(1, 1000), "0.1%");
    assert.equal(formatPercent(1, 0), "0%");
  });

  it("formats relative time", () => {
    const now = Date.UTC(2026, 11, 23, 12, 0, 0);
    const ago = (ms: number) => new Date(now - ms).toISOString();
    assert.equal(formatRelativeTime(ago(10_000), now), "just now");
    assert.equal(formatRelativeTime(ago(5 * 60_000), now), "5 min ago");
    assert.equal(formatRelativeTime(ago(3 * 3_600_000), now), "3 h ago");
    assert.equal(formatRelativeTime(ago(26 * 3_600_000), now), "yesterday");
    assert.equal(formatRelativeTime(ago(3 * 86_400_000), now), "3 days ago");
    assert.equal(formatRelativeTime(ago(30 * 86_400_000), now), "23 Nov 2026");
    assert.equal(formatRelativeTime("not-a-date", now), "");
  });

  it("handles calendar dates and day labels", () => {
    const parsed = parseCalendarDate("2026-12-23");
    assert.ok(parsed);
    assert.equal(parsed?.getUTCFullYear(), 2026);
    assert.equal(parseCalendarDate("bad"), null);
    assert.equal(formatDayLabel("2026-12-23", "2026-12-23"), "Today");
    assert.equal(formatDayLabel("2026-12-22", "2026-12-23"), "Tue 22");
  });

  it("labels countries and retry waits", () => {
    assert.equal(countryLabel("GB"), "United Kingdom");
    assert.equal(countryLabel("US"), "United States");
    assert.equal(countryLabel("Unknown"), "Unknown");
    assert.equal(countryLabel("ZZ"), "ZZ");
    assert.equal(retrySeconds(1500), 2);
    assert.equal(retrySeconds(0), 1);
  });
});
