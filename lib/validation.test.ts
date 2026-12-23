import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isUuid,
  safeFileStem,
  sanitiseTimezone,
  validateDestinationUrl,
  validateName,
  validateSlug,
} from "./validation.ts";
import { buildPublicQrUrl, displayUrl, normaliseOrigin, safeRedirectPath } from "./url.ts";

describe("validateDestinationUrl", () => {
  it("accepts http and https URLs and normalises them", () => {
    const https = validateDestinationUrl("  https://example.com/menu?table=4  ");
    assert.equal(https.ok, true);
    if (https.ok) assert.equal(https.value, "https://example.com/menu?table=4");

    const http = validateDestinationUrl("http://example.com");
    assert.equal(http.ok, true);
    if (http.ok) assert.equal(http.value, "http://example.com/");
  });

  it("rejects dangerous schemes in any casing or with leading whitespace", () => {
    const blocked = [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "  javascript:alert(1)",
      "java\nscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "vbscript:msgbox(1)",
      "blob:https://example.com/abc",
      "ftp://example.com/file",
      "//evil.example",
    ];
    for (const value of blocked) {
      assert.equal(validateDestinationUrl(value).ok, false, value);
    }
  });

  it("rejects malformed URLs and empty input", () => {
    for (const value of ["", "   ", "example.com", "https://", "https://exa mple.com", "not a url", null, 42]) {
      assert.equal(validateDestinationUrl(value).ok, false, String(value));
    }
  });

  it("rejects embedded credentials", () => {
    for (const value of [
      "https://user:pass@example.com",
      "https://user@example.com/path",
      "https://@example.com",
      "http://admin:secret@example.com:8080/",
    ]) {
      assert.equal(validateDestinationUrl(value).ok, false, value);
    }
  });

  it("rejects control characters and overlong URLs", () => {
    assert.equal(validateDestinationUrl("https://example.com/\u0000evil").ok, false);
    assert.equal(validateDestinationUrl(`https://example.com/${"a".repeat(2100)}`).ok, false);
  });
});

describe("validateName", () => {
  it("trims, collapses whitespace and enforces length", () => {
    assert.deepEqual(validateName("  Table   Menu "), { ok: true, value: "Table Menu" });
    assert.equal(validateName("   ").ok, false);
    assert.equal(validateName("a".repeat(80)).ok, true);
    assert.equal(validateName("a".repeat(81)).ok, false);
    assert.equal(validateName(123).ok, false);
  });
});

describe("identifiers", () => {
  it("validates slugs", () => {
    assert.equal(validateSlug("Ab_12-"), "Ab_12-");
    assert.equal(validateSlug("short"), null);
    assert.equal(validateSlug("toolong1"), null);
    assert.equal(validateSlug("abc$de"), null);
    assert.equal(validateSlug(null), null);
  });

  it("validates UUIDs", () => {
    assert.equal(isUuid("3f1c1a2e-8a5b-4c6d-9e0f-123456789abc"), true);
    assert.equal(isUuid("not-a-uuid"), false);
    assert.equal(isUuid("3f1c1a2e-8a5b-4c6d-9e0f-123456789abc' OR 1=1"), false);
  });

  it("sanitises timezones", () => {
    assert.equal(sanitiseTimezone("Europe/London"), "Europe/London");
    assert.equal(sanitiseTimezone("America/Argentina/Buenos_Aires"), "America/Argentina/Buenos_Aires");
    assert.equal(sanitiseTimezone("UTC'; drop table scans;--"), "UTC");
    assert.equal(sanitiseTimezone(""), "UTC");
    assert.equal(sanitiseTimezone("x".repeat(100)), "UTC");
  });

  it("creates safe file stems", () => {
    assert.equal(safeFileStem("Ab_12-"), "Ab_12-");
    assert.equal(safeFileStem("../../etc/passwd"), "qr-code");
  });
});

describe("url helpers", () => {
  it("only allows same-origin redirect paths", () => {
    assert.equal(safeRedirectPath("/dashboard"), "/dashboard");
    assert.equal(safeRedirectPath("/dashboard?tab=1"), "/dashboard?tab=1");
    assert.equal(safeRedirectPath("https://evil.example"), "/dashboard");
    assert.equal(safeRedirectPath("//evil.example"), "/dashboard");
    assert.equal(safeRedirectPath("/\\evil.example"), "/dashboard");
    assert.equal(safeRedirectPath("javascript:alert(1)"), "/dashboard");
    assert.equal(safeRedirectPath("/dash\nboard"), "/dashboard");
    assert.equal(safeRedirectPath(null, "/login"), "/login");
  });

  it("normalises origins and builds public QR URLs", () => {
    assert.equal(normaliseOrigin("https://qr.example.com/"), "https://qr.example.com");
    assert.equal(normaliseOrigin("https://qr.example.com/some/path"), "https://qr.example.com");
    assert.equal(normaliseOrigin("javascript:alert(1)"), null);
    assert.equal(normaliseOrigin("https://user:pass@qr.example.com"), null);
    assert.equal(normaliseOrigin(""), null);
    assert.equal(buildPublicQrUrl("https://qr.example.com/", "abc123"), "https://qr.example.com/r/abc123");
  });

  it("displays readable destinations", () => {
    assert.equal(displayUrl("https://www.example.com/menu?table=4"), "example.com/menu?table=4");
    assert.equal(displayUrl("https://example.com/"), "example.com");
  });
});
