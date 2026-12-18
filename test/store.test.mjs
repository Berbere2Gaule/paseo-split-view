import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  clampRatio,
  COMPOSER_MODE_VALUES,
  composerPropFor,
  DEFAULT_COMPOSER_MODES,
  DEFAULT_ORIENTATION,
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  MAX_RATIO,
  MIN_RATIO,
  nextComposerMode,
  normalizeTarget,
  ORIENTATION_VALUES,
  other,
  PLACEMENTS,
  placementOrientation,
  placementSide,
  sameComposerModes,
  sidePlacement,
  samePickerPrefs,
  sameTarget,
  targetHostId,
  targetKey,
  withAgent,
} from "../shared/logic.ts";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("normalizeTarget trims ids and rejects empty or oversized ids", () => {
  assert.deepEqual(normalizeTarget({ agentId: " a1 ", hostId: " h1 " }), {
    agentId: "a1",
    hostId: "h1",
  });
  assert.deepEqual(normalizeTarget({ agentId: "a1", hostId: "   " }), { agentId: "a1" });
  assert.equal(normalizeTarget({ agentId: "   " }), null);
  assert.equal(normalizeTarget({ agentId: "x".repeat(300) }), null);
  assert.equal(normalizeTarget(null), null);
});

test("sameTarget handles explicit and fallback hostIds across hosts", () => {
  assert.equal(sameTarget({ agentId: "a1", hostId: "h1" }, { agentId: "a1", hostId: "h1" }), true);
  assert.equal(sameTarget({ agentId: "a1", hostId: "h1" }, { agentId: "a1", hostId: "h2" }), false);
  assert.equal(sameTarget({ agentId: "a1" }, { agentId: "a1", hostId: "h1" }), false);
  assert.equal(sameTarget({ agentId: "a1" }, { agentId: "a1", hostId: "h1" }, "h1"), true);
  assert.equal(sameTarget({ agentId: "a1" }, { agentId: "a1", hostId: "h2" }, "h1"), false);
});

test("withAgent moves previous target to empty opposite side and deduplicates across sides", () => {
  const a = { agentId: "a", hostId: "h1" };
  const b = { agentId: "b", hostId: "h1" };
  const c = { agentId: "c", hostId: "h2" };

  const step1 = withAgent({ left: null, right: null }, a, "left");
  assert.deepEqual(step1, { left: a, right: null });

  // Sending a second conversation to the same side shifts the first to the empty side.
  const step2 = withAgent(step1, b, "left");
  assert.deepEqual(step2, { left: b, right: a });

  // Sending the opposite side's conversation to an occupied side swaps them instead of losing one.
  const step3 = withAgent(step2, a, "left");
  assert.deepEqual(step3, { left: a, right: b });

  // Sending the opposite side's conversation to an empty side moves it cleanly.
  const moved = withAgent({ left: null, right: a }, a, "left");
  assert.deepEqual(moved, { left: a, right: null });

  // Multi-host target with same agentId on another host stays distinct.
  const step4 = withAgent(moved, { agentId: "a", hostId: "h2" }, "right");
  assert.deepEqual(step4, { left: a, right: { agentId: "a", hostId: "h2" } });

  // Replacing an occupied side when both are occupied keeps the opposite side intact.
  const step5 = withAgent(step4, c, "right");
  assert.deepEqual(step5, { left: a, right: c });
});

test("clampRatio bounds finite values and falls back on NaN/Infinity", () => {
  assert.equal(clampRatio(0.05), MIN_RATIO);
  assert.equal(clampRatio(0.95), MAX_RATIO);
  assert.equal(clampRatio(0.42), 0.42);
  assert.equal(clampRatio(Number.NaN), DEFAULT_RATIO);
  assert.equal(clampRatio(Number.POSITIVE_INFINITY), DEFAULT_RATIO);
});

test("targetKey, targetHostId, other, and samePickerPrefs behave consistently", () => {
  assert.equal(targetKey({ agentId: "a1" }, "local"), "local:a1");
  assert.equal(targetKey({ agentId: "a1", hostId: "vps" }, "local"), "vps:a1");
  assert.equal(targetHostId({ agentId: "a1" }, "local"), "local");
  assert.equal(other("left"), "right");
  assert.equal(other("right"), "left");
  assert.equal(samePickerPrefs(DEFAULT_PICKER_PREFS, { ...DEFAULT_PICKER_PREFS }), true);
  assert.equal(
    samePickerPrefs(DEFAULT_PICKER_PREFS, { ...DEFAULT_PICKER_PREFS, showSubagents: false }),
    false,
  );
});

test("i18n EN and FR maintain exact key parity", () => {
  const source = fs.readFileSync(path.join(rootDir, "client", "i18n.ts"), "utf8");
  const [enBlock, frBlock] = source.split("    fr: {");
  assert.ok(enBlock && frBlock, "Both en and fr blocks must exist in client/i18n.ts");
  const extractKeys = (block) =>
    [...block.matchAll(/^\s{8}([a-zA-Z0-9_]+):/gm)].map((match) => match[1]);
  const enKeys = extractKeys(enBlock);
  const frKeys = extractKeys(frBlock);
  assert.deepEqual(enKeys, frKeys);
  assert.ok(enKeys.length >= 80);
});

test("OVERVIEW docs follow Paseo registry rules (no install commands)", () => {
  for (const name of ["OVERVIEW.md", "OVERVIEW.fr.md"]) {
    const content = fs.readFileSync(path.join(rootDir, name), "utf8");
    assert.doesNotMatch(content, /\b(paseo plugin add|npm install|npm i)\b/i, `${name} contains forbidden install command`);
  }
});

test("composer mode helpers and orientation constants behave consistently", () => {
  assert.deepEqual([...ORIENTATION_VALUES], ["horizontal", "vertical"]);
  assert.equal(DEFAULT_ORIENTATION, "horizontal");
  assert.deepEqual([...COMPOSER_MODE_VALUES], ["full", "watch"]);
  assert.equal(nextComposerMode("full"), "watch");
  assert.equal(nextComposerMode("watch"), "full");
  assert.equal(composerPropFor("full"), undefined);
  assert.equal(composerPropFor("watch"), false);
  assert.equal(sameComposerModes(DEFAULT_COMPOSER_MODES, { left: "full", right: "full" }), true);
  assert.equal(sameComposerModes(DEFAULT_COMPOSER_MODES, { left: "watch", right: "full" }), false);
});

test("manifest id, package name, icon, and media assets are valid and present", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "paseo-plugin.json"), "utf8"));
  assert.equal(manifest.id, pkg.name);
  assert.ok(manifest.icon, "manifest.icon must be set");
  assert.ok(fs.existsSync(path.join(rootDir, manifest.icon)), `Missing ${manifest.icon}`);
  assert.ok(Array.isArray(manifest.media) && manifest.media.length > 0, "manifest.media must have at least one image");
  for (const mediaPath of manifest.media) {
    assert.ok(fs.existsSync(path.join(rootDir, mediaPath)), `Missing ${mediaPath}`);
  }
  for (const [locale, entry] of Object.entries(manifest.translations ?? {})) {
    if (Array.isArray(entry.media)) {
      for (const mediaPath of entry.media) {
        assert.ok(
          fs.existsSync(path.join(rootDir, mediaPath)),
          `Missing ${locale} media asset ${mediaPath}`,
        );
      }
    }
  }
});


test("placements map to a stored side and a layout", () => {
  assert.deepEqual([...PLACEMENTS], ["left", "right", "top", "bottom"]);
  assert.deepEqual(
    PLACEMENTS.map((placement) => [placementSide(placement), placementOrientation(placement)]),
    [
      ["left", "horizontal"],
      ["right", "horizontal"],
      ["left", "vertical"],
      ["right", "vertical"],
    ],
  );
  for (const placement of PLACEMENTS) {
    assert.equal(
      sidePlacement(placementSide(placement), placementOrientation(placement)),
      placement,
    );
  }
});
