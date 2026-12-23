import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  activePresetId,
  assessQrDesign,
  contrastRatio,
  formatContrast,
  MIN_QR_CONTRAST,
  normaliseHexColor,
  QR_PRESETS,
  RECOMMENDED_QR_CONTRAST,
  validateQrDesign,
} from "./color.ts";

describe("colour utilities", () => {
  it("normalises hex colours", () => {
    assert.equal(normaliseHexColor(" #AABBCC "), "#aabbcc");
    assert.equal(normaliseHexColor("#abc"), null);
    assert.equal(normaliseHexColor("red"), null);
    assert.equal(normaliseHexColor("url(javascript:alert(1))"), null);
    assert.equal(normaliseHexColor(null), null);
  });

  it("computes WCAG contrast ratios", () => {
    assert.equal(Math.round(contrastRatio("#000000", "#ffffff")), 21);
    assert.equal(Math.round(contrastRatio("#ffffff", "#000000")), 21);
    assert.equal(Math.round(contrastRatio("#777777", "#777777")), 1);
    assert.ok(contrastRatio("#1c1917", "#ffffff") > 15);
  });

  it("formats ratios", () => {
    assert.equal(formatContrast(21), "21:1");
    assert.equal(formatContrast(4.567), "4.6:1");
  });
});

describe("assessQrDesign", () => {
  it("blocks low-contrast combinations", () => {
    const result = assessQrDesign("#bbbbbb", "#cccccc");
    assert.equal(result.level, "error");
    assert.ok(result.ratio < MIN_QR_CONTRAST);
    assert.equal(result.errors.length, 1);
  });

  it("warns on inverted colour schemes but does not block them", () => {
    const result = assessQrDesign("#ffffff", "#000000");
    assert.equal(result.level, "warning");
    assert.equal(result.errors.length, 0);
    assert.match(result.warnings[0] ?? "", /inverted/i);
  });

  it("warns below the recommended ratio and passes strong designs", () => {
    const borderline = assessQrDesign("#8a8a8a", "#ffffff");
    assert.ok(borderline.ratio >= MIN_QR_CONTRAST && borderline.ratio < RECOMMENDED_QR_CONTRAST);
    assert.equal(borderline.level, "warning");

    const good = assessQrDesign("#000000", "#ffffff");
    assert.equal(good.level, "good");
    assert.deepEqual(good.warnings, []);
  });

  it("treats invalid hex as an error", () => {
    assert.equal(assessQrDesign("nope", "#ffffff").level, "error");
  });

  it("keeps every shipped preset reliable (errors are never allowed)", () => {
    for (const preset of QR_PRESETS) {
      const assessment = assessQrDesign(preset.fg, preset.bg);
      assert.notEqual(assessment.level, "error", preset.name);
      assert.ok(assessment.ratio >= MIN_QR_CONTRAST, preset.name);
      assert.equal(activePresetId({ fg: preset.fg, bg: preset.bg }), preset.id);
    }
  });
});

describe("validateQrDesign (server gate)", () => {
  it("accepts valid designs and normalises colours", () => {
    const result = validateQrDesign("#000000", "#FFFFFF");
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.design, { fg: "#000000", bg: "#ffffff" });
      assert.equal(result.assessment.level, "good");
    }
  });

  it("rejects malformed colours and unscannable contrast", () => {
    assert.equal(validateQrDesign("black", "#ffffff").ok, false);
    assert.equal(validateQrDesign("#000000", null).ok, false);
    assert.equal(validateQrDesign("#cccccc", "#dddddd").ok, false);
  });
});
