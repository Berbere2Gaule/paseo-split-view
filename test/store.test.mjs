import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { veil } from "../shared/veil.ts";
import {
  isDarkAppearance,
  isWorkspaceLabelColor,
  labelForeground,
  labelPillColors,
} from "../shared/label-colors.ts";
import {
  agentUrgencyPriority,
  applyForwardPrefix,
  assignAgent,
  buildProjectLabels,
  canChooseIsolation,
  clampRatio,
  clampRatioForSize,
  clearModalFilters,
  commitCompareSession,
  compareSessionForSend,
  compareAgentUrgency,
  compareTitleLabels,
  COMPOSER_MODE_VALUES,
  composerPropFor,
  computeConversationLabels,
  conversationSortLabel,
  countModalFilters,
  createSplitStoreCore,
  DEFAULT_COMPOSER_MODES,
  DEFAULT_ORIENTATION,
  DEFAULT_PICKER_FILTERS,
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  DEFAULT_RATIOS,
  DEFAULT_SPLIT_UI,
  displayedSlotsFor,
  effectiveComposerProp,
  extractLastAssistantMessage,
  fold,
  formatProviderName,
  formatSlotSubtitle,
  isNewNativeSession,
  isPairPinned,
  labelFilterOptions,
  matchesLabelFilter,
  projectWorkspaceInput,
  matchesPeriodFilter,
  MAX_COLLAPSED_GROUPS,
  MAX_COLLAPSED_PROJECT_PILLS,
  MAX_INLINE_PAIRS,
  MAX_PINNED_PAIRS,
  MAX_PINNED_PROJECTS,
  MAX_RATIO,
  MAX_RECENT_PAIRS,
  mergeHydratedLayout,
  MIN_PANE_WIDTH_NARROW,
  MIN_PANE_WIDTH_WIDE,
  MIN_RATIO,
  minPaneWidthForSize,
  NATIVE_SESSION_CLOCK_SKEW_MS,
  NATIVE_SESSION_WINDOW_MS,
  nextComposerMode,
  normalizeGroupCollapseKey,
  normalizeProjectKey,
  normalizeSavedGroupBy,
  normalizeTarget,
  ORIENTATION_VALUES,
  other,
  OTHER_PROJECT_KEY,
  pendingNativeAfterAssign,
  pendingNativeAfterSwap,
  pickSecondOpinionChoice,
  PLACEMENTS,
  placementOrientation,
  placementSide,
  recordRecentPair,
  resolveSelectableProviders,
  sameComposerModes,
  samePickerFilters,
  samePickerPrefs,
  sameRatios,
  sameRecentPairs,
  sameSplitUi,
  sameStringList,
  selectInlinePairs,
  selectVisibleProjectPills,
  setCollapsedGroupsForKeys,
  shouldCaptureUndo,
  sideFacing,
  sidePlacement,
  sameTarget,
  sortPickerGroups,
  sortProjectOptions,
  splitUiAfterSwap,
  splitUiForCompare,
  splitUiForFocus,
  startCompareSession,
  targetHostId,
  targetKey,
  toggleCollapsedGroup,
  toggleListValue,
  togglePinnedPair,
  togglePinnedProject,
  withAgent,
} from "../shared/logic.ts";

import {
  createSplitStatePublisher,
  getSidebarHostStyles,
  getSplitPublishedState,
  INACTIVE_SPLIT_STATE,
  subscribeSidebarHostStyles,
  subscribeSplitPublishedState,
} from "../client/bridge.ts";
import { defineTranslations } from "../node_modules/@getpaseo/plugin/dist/client/translations.js";
import { en } from "../client/locales/en.ts";
import { es } from "../client/locales/es.ts";
import { fr } from "../client/locales/fr.ts";
import { ja } from "../client/locales/ja.ts";
import { ko } from "../client/locales/ko.ts";
import { ptBR } from "../client/locales/pt-BR.ts";
import { ru } from "../client/locales/ru.ts";
import { zhCN } from "../client/locales/zh-CN.ts";

const ALL_LOCALES = {
  en,
  fr,
  es,
  "pt-BR": ptBR,
  "zh-CN": zhCN,
  ja,
  ko,
  ru,
};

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

test("all locales maintain exact key parity, placeholders, and canonical tags", () => {
  const flatten = (tree) => {
    const out = new Map();
    for (const [section, entries] of Object.entries(tree)) {
      for (const [key, value] of Object.entries(entries)) {
        out.set(`${section}.${key}`, value);
      }
    }
    return out;
  };
  const placeholders = (text) =>
    [...text.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map((m) => m[1]).sort();

  const enFlat = flatten(ALL_LOCALES.en);
  const enKeys = [...enFlat.keys()];
  assert.ok(enKeys.length >= 150);

  for (const [locale, tree] of Object.entries(ALL_LOCALES)) {
    assert.equal(
      Intl.getCanonicalLocales(locale)[0],
      locale,
      `Locale tag must be canonical: ${locale}`,
    );
    const flat = flatten(tree);
    assert.deepEqual([...flat.keys()], enKeys, `Key mismatch in locale ${locale}`);
    for (const [key, value] of flat.entries()) {
      assert.equal(typeof value, "string", `${locale}:${key} must be a string`);
      assert.ok(value.trim().length > 0, `${locale}:${key} must not be empty`);
      assert.deepEqual(
        placeholders(value),
        placeholders(enFlat.get(key)),
        `Placeholder mismatch in ${locale}:${key}`,
      );
    }
  }
});

test("Paseo accepts the translations: one it refuses keeps the whole plugin from loading", () => {
  assert.doesNotThrow(() => defineTranslations({ resources: ALL_LOCALES }));
});

test("each language uses Paseo's word for a workspace: a session is what Paseo imports", () => {
  const session = /\bsessions?\b|sesi[oó]n|sess(ão|ões)|会话|セッション|세션|сесси/i;
  for (const [locale, tree] of Object.entries(ALL_LOCALES)) {
    for (const [section, entries] of Object.entries(tree)) {
      for (const [key, text] of Object.entries(entries)) {
        assert.doesNotMatch(text, session, `${locale} ${section}.${key}`);
      }
    }
  }
});

test("OVERVIEW docs exist for every locale and follow Paseo registry rules", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "paseo-plugin.json"), "utf8"));
  for (const locale of Object.keys(ALL_LOCALES)) {
    const name = locale === "en" ? "OVERVIEW.md" : `OVERVIEW.${locale}.md`;
    const filePath = path.join(rootDir, name);
    assert.ok(fs.existsSync(filePath), `Missing ${name}`);
    const content = fs.readFileSync(filePath, "utf8");
    assert.doesNotMatch(
      content,
      /\b(paseo plugin add|npm install|npm i)\b/i,
      `${name} contains forbidden install command`,
    );
    if (locale !== "en") {
      const entry = manifest.translations?.[locale];
      assert.ok(entry?.name?.trim(), `Missing manifest.translations.${locale}.name`);
      assert.ok(entry?.description?.trim(), `Missing manifest.translations.${locale}.description`);
    }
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

test("sameRatios compares horizontal and vertical ratios independently", () => {
  assert.equal(sameRatios(DEFAULT_RATIOS, { horizontal: 0.5, vertical: 0.5 }), true);
  assert.equal(sameRatios(DEFAULT_RATIOS, { horizontal: 0.6, vertical: 0.5 }), false);
  assert.equal(sameRatios(DEFAULT_RATIOS, { horizontal: 0.5, vertical: 0.4 }), false);
});

test("buildProjectLabels keeps unique names clean and disambiguates cross-host collisions", () => {
  const hostLabels = new Map([
    ["pc", "ASUS-TUF"],
    ["vps", "VPS Hostkey"],
  ]);
  const built = buildProjectLabels(
    [
      { key: "pc:p1", name: "Nassim", hostId: "pc" },
      { key: "vps:p2", name: "Documents", hostId: "vps" },
      { key: "pc:p3", name: "SplitView", hostId: "pc" },
      { key: "vps:p4", name: "splitview", hostId: "vps" },
    ],
    hostLabels,
  );
  assert.equal(built.labels.get("pc:p1"), "Nassim");
  assert.equal(built.labels.get("vps:p2"), "Documents");
  assert.equal(built.labels.get("pc:p3"), "SplitView · ASUS-TUF");
  assert.equal(built.labels.get("vps:p4"), "splitview · VPS Hostkey");
  assert.deepEqual(
    built.options.map((o) => o.key),
    ["vps:p2", "pc:p1", "pc:p3", "vps:p4"],
  );
});

test("formatProviderName maps known providers and capitalizes custom IDs", () => {
  assert.equal(formatProviderName("claude"), "Claude");
  assert.equal(formatProviderName("codex"), "Codex");
  assert.equal(formatProviderName("opencode"), "OpenCode");
  assert.equal(formatProviderName("my-custom_agent"), "My Custom Agent");
  assert.equal(formatProviderName("   "), "");
});

test("resolveSelectableProviders filters unusable entries and prioritizes shown/default models", () => {
  const resolved = resolveSelectableProviders([
    {
      provider: "disabled",
      status: "ready",
      enabled: false,
      models: [{ id: "m1", label: "M1" }],
    },
    {
      provider: "loading-prov",
      status: "loading",
      enabled: true,
      models: [{ id: "m1", label: "M1" }],
    },
    {
      provider: "empty-prov",
      status: "ready",
      enabled: true,
      models: [{ id: "hidden", label: "Hidden", isSelectable: false }],
    },
    {
      provider: "claude",
      status: "ready",
      enabled: true,
      shownModels: ["opus", "sonnet"],
      models: [
        { id: "old", label: "Old", legacy: true },
        { id: "haiku", label: "Haiku" },
        { id: "sonnet", label: "Sonnet", isDefault: true },
        { id: "opus", label: "Opus" },
      ],
    },
    {
      provider: "codex",
      status: "ready",
      enabled: true,
      label: "OpenAI Codex",
      models: [
        { id: "legacy-1", label: "Legacy 1", legacy: true },
        { id: "gpt-next", label: "GPT Next" },
      ],
    },
  ]);

  assert.equal(resolved.length, 2);
  assert.equal(resolved[0].id, "claude");
  assert.equal(resolved[0].label, "Claude");
  assert.equal(resolved[0].defaultModelId, "sonnet");
  assert.deepEqual(
    resolved[0].primaryModels.map((m) => m.id),
    ["opus", "sonnet"],
  );
  assert.deepEqual(
    resolved[0].extraModels.map((m) => m.id),
    ["haiku", "old"],
  );

  assert.equal(resolved[1].id, "codex");
  assert.equal(resolved[1].label, "OpenAI Codex");
  assert.equal(resolved[1].defaultModelId, "gpt-next");
  assert.deepEqual(
    resolved[1].primaryModels.map((m) => m.id),
    ["gpt-next"],
  );
  assert.deepEqual(
    resolved[1].extraModels.map((m) => m.id),
    ["legacy-1"],
  );
});

test("recordRecentPair deduplicates pairs regardless of order and caps length", () => {
  const a = { agentId: "a", hostId: "h1" };
  const b = { agentId: "b", hostId: "h1" };
  const c = { agentId: "c", hostId: "h2" };
  const d = { agentId: "d", hostId: "h2" };
  const e = { agentId: "e", hostId: "h1" };

  // Incomplete or identical pairs are ignored.
  assert.deepEqual(recordRecentPair([], a, null), []);
  assert.deepEqual(recordRecentPair([], a, a), []);

  let list = recordRecentPair([], a, b);
  assert.equal(list.length, 1);

  // Recording the exact top pair returns the same array reference.
  assert.equal(recordRecentPair(list, a, b), list);

  // Reversed pair replaces the existing entry at the top instead of duplicating.
  list = recordRecentPair(list, b, a);
  assert.equal(list.length, 1);
  assert.deepEqual(list[0], { left: b, right: a });

  // Capped at MAX_RECENT_PAIRS.
  list = recordRecentPair(list, a, c);
  list = recordRecentPair(list, a, d);
  list = recordRecentPair(list, a, e);
  assert.equal(list.length, MAX_RECENT_PAIRS);
  assert.deepEqual(list[0], { left: a, right: e });
  assert.equal(sameRecentPairs(list, [...list]), true);
});

test("extractLastAssistantMessage returns the newest non-empty assistant reply", () => {
  assert.equal(extractLastAssistantMessage([]), null);
  assert.equal(
    extractLastAssistantMessage([
      { item: { type: "user_message", text: "Hi" } },
      { item: { type: "tool_call" } },
    ]),
    null,
  );
  assert.equal(
    extractLastAssistantMessage([
      { item: { type: "assistant_message", text: "First reply" } },
      { item: { type: "tool_call" } },
      { item: { type: "assistant_message", text: "  Final answer  " } },
      { item: { type: "assistant_message", text: "   " } },
      { item: { type: "notification", text: "ignored" } },
    ]),
    "Final answer",
  );
});

test("fold handles null, undefined, empty strings, and strips accents safely", () => {
  assert.equal(fold(null), "");
  assert.equal(fold(undefined), "");
  assert.equal(fold(""), "");
  assert.equal(fold("Vue Scindée — État"), "vue scindee — etat");
});

test("assignAgent unifies transitions and moves composer modes with conversations", () => {
  const a = { agentId: "a", hostId: "h1" };
  const b = { agentId: "b", hostId: "h1" };
  const c = { agentId: "c", hostId: "h2" };

  // Start with A in watch mode on the left and B in full mode on the right.
  const swapped = assignAgent({ left: a, right: b }, { left: "watch", right: "full" }, b, "left", "h1");
  assert.deepEqual(swapped, {
    left: b,
    right: a,
    composer: { left: "full", right: "watch" },
  });

  // Placing C on left when right is empty shifts A (and its watch mode) to the right.
  const shifted = assignAgent({ left: a, right: null }, { left: "watch", right: "full" }, c, "left", "h1");
  assert.deepEqual(shifted, {
    left: c,
    right: a,
    composer: { left: "full", right: "watch" },
  });

  // Clearing left resets left's mode while keeping right intact.
  const cleared = assignAgent({ left: c, right: a }, { left: "watch", right: "watch" }, null, "left", "h1");
  assert.deepEqual(cleared, {
    left: null,
    right: a,
    composer: { left: "full", right: "watch" },
  });
});

test("mergeHydratedLayout merges per-side without dropping untouched saved slot", () => {
  const a = { agentId: "a", hostId: "h1" };
  const b = { agentId: "b", hostId: "h1" };
  const c = { agentId: "c", hostId: "h2" };
  const baseLayout = {
    left: null,
    right: null,
    ratios: DEFAULT_RATIOS,
    orientation: DEFAULT_ORIENTATION,
    composer: DEFAULT_COMPOSER_MODES,
    prefs: DEFAULT_PICKER_PREFS,
    recentPairs: [],
    pinnedPairs: [],
  };
  const saved = {
    ...baseLayout,
    left: a,
    right: b,
    ratios: { horizontal: 0.35, vertical: 0.65 },
    composer: { left: "watch", right: "full" },
  };
  const current = {
    ...baseLayout,
    left: c,
    composer: { left: "full", right: "full" },
  };
  const dirty = {
    left: true,
    right: false,
    horizontalRatio: false,
    verticalRatio: false,
    orientation: false,
    leftComposer: true,
    rightComposer: false,
    prefs: false,
    recentPairs: false,
    pinnedPairs: false,
  };

  const merged = mergeHydratedLayout(current, saved, dirty, "h1");
  assert.deepEqual(merged.left, c);
  assert.deepEqual(merged.right, b);
  assert.deepEqual(merged.ratios, { horizontal: 0.35, vertical: 0.65 });
  assert.deepEqual(merged.composer, { left: "full", right: "full" });

  // Deduplicates if the pre-hydration side placed the opposite side's saved target.
  const deduped = mergeHydratedLayout({ ...current, left: b }, saved, dirty, "h1");
  assert.deepEqual(deduped.left, b);
  assert.equal(deduped.right, null);
});

test("a conversation sent during a comparison faces the anchor, whichever side it is sent to", () => {
  const [a, b, c, d] = ["a", "b", "c", "d"].map((agentId) => ({ agentId, hostId: "h1" }));
  const slots = { left: a, right: b };
  const session = { anchor: c, anchorSide: "left", pickSide: "right" };
  const pairAfter = (side) => {
    const core = createSplitStoreCore();
    core.setSlots(slots, "h1");
    assert.equal(core.commitCompare(compareSessionForSend(session, side, false), d, "h1"), true);
    return core.getSlots();
  };
  assert.deepEqual(pairAfter("right"), { left: c, right: d });
  assert.deepEqual(pairAfter("left"), { left: d, right: c });
  // Sending the anchor itself moves it and keeps asking for the second conversation.
  assert.deepEqual(compareSessionForSend(session, "right", true), { anchor: c, anchorSide: "right", pickSide: "left" });
  assert.deepEqual(displayedSlotsFor(slots, session), { left: c, right: b });
  assert.equal(displayedSlotsFor(slots, null), slots);
});

test("startCompareSession and commitCompareSession are non-destructive and preserve modes", () => {
  const a = { agentId: "a", hostId: "h1" };
  const b = { agentId: "b", hostId: "h1" };
  const c = { agentId: "c", hostId: "h2" };

  // Comparing from B (already on the right) anchors right and picks left.
  const fromRight = startCompareSession({ left: a, right: b }, b, "h1");
  assert.deepEqual(fromRight, { anchor: b, anchorSide: "right", pickSide: "left" });

  // Comparing from C (outside pair) previews C on left and picks right.
  const fromOutside = startCompareSession({ left: a, right: b }, c, "h1");
  assert.deepEqual(fromOutside, { anchor: c, anchorSide: "left", pickSide: "right" });

  // Picking the anchor itself is rejected.
  assert.equal(
    commitCompareSession({ left: a, right: b }, { left: "watch", right: "full" }, fromOutside, c, "h1"),
    null,
  );

  // Committing C with A preserves A's existing watch mode.
  const committed = commitCompareSession(
    { left: a, right: b },
    { left: "watch", right: "full" },
    fromOutside,
    a,
    "h1",
  );
  assert.deepEqual(committed, {
    left: c,
    right: a,
    composer: { left: "full", right: "watch" },
  });
});

test("computeConversationLabels leads with agent title for subagents and shared workspaces", () => {
  const ws = { title: "Ajouter plugin Paseo", name: "nassim", projectDisplayName: "Nassim" };

  // Normal standalone conversation aligns with sidebar (workspace title first).
  const normal = computeConversationLabels({
    agent: { title: "Tu peux lancer un agent", parentAgentId: null },
    workspace: ws,
    hostLabel: "ASUS-TUF",
    multiHost: true,
    fallbackTitle: "Untitled",
  });
  assert.equal(normal.primary, "Ajouter plugin Paseo");
  assert.equal(normal.agentTitle, "Tu peux lancer un agent");
  assert.equal(normal.workspaceTitle, null);

  // Subagent leads with agent title so sibling subagents are immediately distinguishable.
  const sub = computeConversationLabels({
    agent: { title: "[Comité] Audit (Opus 5.5)", parentAgentId: "parent-1" },
    workspace: ws,
    hostLabel: "ASUS-TUF",
    multiHost: true,
    fallbackTitle: "Untitled",
  });
  assert.equal(sub.primary, "[Comité] Audit (Opus 5.5)");
  assert.equal(sub.workspaceTitle, "Ajouter plugin Paseo");
  assert.equal(sub.agentTitle, null);

  // Shared workspace forces agent title first even for root conversations.
  const shared = computeConversationLabels({
    agent: { title: "Session 2", parentAgentId: null },
    workspace: ws,
    preferAgentTitle: true,
    fallbackTitle: "Untitled",
  });
  assert.equal(shared.primary, "Session 2");
  assert.equal(shared.workspaceTitle, "Ajouter plugin Paseo");
});

test("effectiveComposerProp hides composer when hidden or in watch mode", () => {
  assert.equal(effectiveComposerProp("full", false), undefined);
  assert.equal(effectiveComposerProp("full", true), false);
  assert.equal(effectiveComposerProp("watch", false), false);
  assert.equal(effectiveComposerProp("watch", true), false);
});

test("clampRatioForSize subtracts divider thickness and rounds to 0.001", () => {
  // 610px total - 10px divider = 600px usable -> 300px min forces 0.5 exactly.
  assert.equal(clampRatioForSize(0.25, 610, 300, 10), 0.5);
  assert.equal(clampRatioForSize(0.75, 610, 300, 10), 0.5);
  // 1010px total - 10px divider = 1000px usable -> 300px min gives [0.3, 0.7].
  assert.equal(clampRatioForSize(0.2, 1010, 300, 10), 0.3);
  assert.equal(clampRatioForSize(0.8, 1010, 300, 10), 0.7);
  assert.equal(clampRatioForSize(0.456789, 1010, 300, 10), 0.457);
});

test("normalizeSavedGroupBy migrates legacy workspace value to project", () => {
  assert.equal(normalizeSavedGroupBy("workspace"), "project");
  assert.equal(normalizeSavedGroupBy("project"), "project");
  assert.equal(normalizeSavedGroupBy("host"), "host");
  assert.equal(normalizeSavedGroupBy("unknown"), "none");
});

test("minPaneWidthForSize unlocks dragging on narrow tablets while keeping wide minimum", () => {
  assert.equal(minPaneWidthForSize(620), MIN_PANE_WIDTH_NARROW);
  assert.equal(minPaneWidthForSize(719), MIN_PANE_WIDTH_NARROW);
  assert.equal(minPaneWidthForSize(720), MIN_PANE_WIDTH_WIDE);
  assert.equal(minPaneWidthForSize(1200), MIN_PANE_WIDTH_WIDE);
  assert.equal(minPaneWidthForSize(0), MIN_PANE_WIDTH_WIDE);
  // On a 620px tablet with a 16px touch divider, 220px min allows resizing down to ~0.364 instead of locking at 0.5.
  assert.ok(clampRatioForSize(0.3, 620, minPaneWidthForSize(620), 16) < 0.4);
});

test("togglePinnedPair and isPairPinned match regardless of side order and cap length", () => {
  const a = { agentId: "a", hostId: "h1" };
  const b = { agentId: "b", hostId: "h1" };
  const c = { agentId: "c", hostId: "h2" };
  const d = { agentId: "d", hostId: "h2" };
  const e = { agentId: "e", hostId: "h1" };

  let pinned = togglePinnedPair([], a, b, "h1");
  assert.equal(pinned.length, 1);
  assert.equal(isPairPinned(pinned, a, b, "h1"), true);
  assert.equal(isPairPinned(pinned, b, a, "h1"), true);

  // Toggling with reversed order unpins cleanly.
  assert.deepEqual(togglePinnedPair(pinned, b, a, "h1"), []);

  // Caps at MAX_PINNED_PAIRS keeping newest pins.
  pinned = togglePinnedPair(pinned, a, c, "h1");
  pinned = togglePinnedPair(pinned, a, d, "h1");
  pinned = togglePinnedPair(pinned, a, e, "h1");
  assert.equal(pinned.length, MAX_PINNED_PAIRS);
  assert.equal(isPairPinned(pinned, a, e, "h1"), true);
  assert.equal(isPairPinned(pinned, a, b, "h1"), false);
});

test("shouldCaptureUndo triggers only when an existing conversation is dropped or replaced", () => {
  const a = { agentId: "a", hostId: "h1" };
  const b = { agentId: "b", hostId: "h1" };
  const c = { agentId: "c", hostId: "h2" };

  // Filling an empty side or swapping drops nothing.
  assert.equal(shouldCaptureUndo({ left: a, right: null }, { left: a, right: b }, "h1"), false);
  assert.equal(shouldCaptureUndo({ left: a, right: b }, { left: b, right: a }, "h1"), false);
  // Shifting A to empty right while placing C on left drops nothing.
  assert.equal(shouldCaptureUndo({ left: a, right: null }, { left: c, right: a }, "h1"), false);
  // Removing or overwriting captures undo.
  assert.equal(shouldCaptureUndo({ left: a, right: b }, { left: null, right: b }, "h1"), true);
  assert.equal(shouldCaptureUndo({ left: a, right: b }, { left: c, right: b }, "h1"), true);
});

test("applyForwardPrefix swaps, toggles, and preserves manual edits cleanly", () => {
  const p1 = "Critique:\n\n";
  const p2 = "Summarize:\n\n";
  const body = "Here is the architecture plan.";

  const withP1 = applyForwardPrefix(body, null, p1);
  assert.equal(withP1, `${p1}${body}`);
  // Switching to p2 replaces p1 without duplicating.
  const withP2 = applyForwardPrefix(withP1, p1, p2);
  assert.equal(withP2, `${p2}${body}`);
  // Toggling off restores the body.
  assert.equal(applyForwardPrefix(withP2, p2, null), body);
  // Idempotent if prefix already present.
  assert.equal(applyForwardPrefix(withP2, null, p2), withP2);
});

test("createSplitStoreCore integration: pre-hydration merge, revision conflict, undo, and pinned pairs", () => {
  const events = [];
  const store = createSplitStoreCore((changes) => events.push(changes));
  const a = { agentId: "a", hostId: "pc" };
  const b = { agentId: "b", hostId: "vps" };
  const c = { agentId: "c", hostId: "vps" };

  const baseSaved = {
    left: "a",
    leftHost: "pc",
    right: "b",
    rightHost: "vps",
    ratio: 0.4,
    verticalRatio: 0.6,
    orientation: "horizontal",
    leftComposer: "watch",
    rightComposer: "full",
    groupBy: "project",
    sortBy: "recent",
    showSubagents: true,
    showPreview: true,
    showTimestamps: true,
    recentPairs: [{ left: "a", leftHost: "pc", right: "b", rightHost: "vps" }],
    pinnedPairs: [{ left: "a", leftHost: "pc", right: "b", rightHost: "vps" }],
  };

  // 1. User places C on right BEFORE settings finish hydrating.
  store.assignSlot("right", c, "pc");
  assert.equal(store.isHydrated(), false);
  assert.equal(store.getUndoSnapshot(), null);

  // 2. Hydration arrives: preserves local right=C while restoring untouched left=A (watch), ratios, and pinnedPairs.
  store.hydrate(baseSaved);
  assert.equal(store.isHydrated(), true);
  assert.deepEqual(store.getSlots(), { left: a, right: c });
  assert.deepEqual(store.getComposerModes(), { left: "watch", right: "full" });
  assert.deepEqual(store.getRatios(), { horizontal: 0.4, vertical: 0.6 });
  assert.equal(store.getPinnedPairs().length, 1);
  assert.equal(store.matchesSaved(baseSaved), false);

  // 3. Clearing left (×) captures Undo snapshot with A in watch mode; undoing restores it cleanly.
  store.assignSlot("left", null, "pc");
  assert.deepEqual(store.getSlots(), { left: null, right: c });
  assert.ok(store.getUndoSnapshot());
  assert.equal(store.undoLastChange("pc"), true);
  assert.deepEqual(store.getSlots(), { left: a, right: c });
  assert.deepEqual(store.getComposerModes(), { left: "watch", right: "full" });
  assert.equal(store.getUndoSnapshot(), null);

  // 4. Pinning current pair (A + C) updates persisted payload and matchesSaved round-trips cleanly.
  assert.equal(store.togglePinPair(a, c, "pc"), true);
  assert.equal(store.getPinnedPairs().length, 2);
  const savedPayload = store.toSettingsPayload();
  assert.equal(store.matchesSaved(savedPayload), true);
  store.clearDirtyFlags();

  // 5. Revision conflict reload: local ratio edit is preserved while remote orientation update is adopted.
  store.setRatio(0.35, "horizontal");
  store.reconcileReloaded({ ...savedPayload, ratio: 0.55, orientation: "vertical" });
  assert.equal(store.getRatios().horizontal, 0.35);
  assert.equal(store.getOrientation(), "vertical");

  // 6. Swapping dismisses any pending undo snapshot.
  store.assignSlot("right", b, "pc");
  assert.ok(store.getUndoSnapshot());
  store.swapSlotsAndModes();
  assert.equal(store.getUndoSnapshot(), null);
  assert.deepEqual(store.getSlots(), { left: b, right: a });
  assert.ok(events.length > 0);
});

test("isNewNativeSession recognizes only root sessions created after leaving", () => {
  const startedAt = Date.parse("2026-12-23T12:00:00Z");
  const pending = { side: "right", compare: null, startedAt, knownAgentKeys: new Set(["old"]) };
  const agent = (over = {}) => ({
    key: "new",
    createdAt: "2026-12-23T12:03:00Z",
    status: "running",
    background: false,
    parentAgentId: null,
    ...over,
  });
  const now = startedAt + 4 * 60_000;

  assert.equal(isNewNativeSession(agent(), pending, now), true);
  assert.equal(isNewNativeSession(agent({ key: "old" }), pending, now), false);
  assert.equal(isNewNativeSession(agent({ background: true }), pending, now), false);
  assert.equal(isNewNativeSession(agent({ parentAgentId: "p" }), pending, now), false);
  assert.equal(isNewNativeSession(agent({ status: "closed" }), pending, now), false);
  assert.equal(isNewNativeSession(agent({ createdAt: "not a date" }), pending, now), false);

  // A host clock running slightly late is tolerated; agents of a host that loads late are not.
  const createdBefore = (ms) => agent({ createdAt: new Date(startedAt - ms).toISOString() });
  assert.equal(isNewNativeSession(createdBefore(NATIVE_SESSION_CLOCK_SKEW_MS), pending, now), true);
  assert.equal(
    isNewNativeSession(createdBefore(NATIVE_SESSION_CLOCK_SKEW_MS + 1000), pending, now),
    false,
  );

  assert.equal(isNewNativeSession(agent(), pending, startedAt + NATIVE_SESSION_WINDOW_MS), true);
  assert.equal(
    isNewNativeSession(agent(), pending, startedAt + NATIVE_SESSION_WINDOW_MS + 1),
    false,
  );
});

test("a pending native session follows its side through assignments and swaps", () => {
  const compare = { anchor: { agentId: "a" }, anchorSide: "left", pickSide: "right" };
  const pending = { side: "right", compare, startedAt: 0, knownAgentKeys: new Set() };

  assert.equal(pendingNativeAfterAssign(pending, "right"), null);
  const afterOther = pendingNativeAfterAssign(pending, "left");
  assert.equal(afterOther.side, "right");
  assert.equal(afterOther.compare, null);
  // Nothing to change: the same object avoids a useless notification.
  assert.equal(pendingNativeAfterAssign(afterOther, "left"), afterOther);

  const swapped = pendingNativeAfterSwap(pending);
  assert.equal(swapped.side, "left");
  assert.equal(swapped.compare, null);
});

test("sideFacing follows the source conversation, even after a swap", () => {
  const source = { agentId: "a", hostId: "h1" };
  const peer = { agentId: "b", hostId: "h1" };
  assert.equal(sideFacing({ left: source, right: peer }, source, "right"), "right");
  assert.equal(sideFacing({ left: peer, right: source }, source, "right"), "left");
  assert.equal(sideFacing({ left: { agentId: "a" }, right: null }, source, "left", "h1"), "right");
  assert.equal(sideFacing({ left: peer, right: null }, source, "right"), "right");
});

test("pickSecondOpinionChoice never preselects the source model when another exists", () => {
  const provider = (id, primary, extra = []) => ({
    id,
    label: id,
    primaryModels: primary.map((m) => ({ id: m, label: m })),
    extraModels: extra.map((m) => ({ id: m, label: m })),
    defaultModelId: primary[0],
  });
  const claude = provider("claude", ["opus", "sonnet"]);
  const codex = provider("codex", ["astra"], ["mini"]);
  const source = { provider: "claude", model: "opus" };

  assert.deepEqual(pickSecondOpinionChoice([claude, codex], source, null), {
    providerId: "codex",
    modelId: "astra",
  });
  assert.deepEqual(
    pickSecondOpinionChoice([claude, codex], source, { providerId: "codex", modelId: "mini" }),
    { providerId: "codex", modelId: "mini" },
  );
  // The remembered choice is the source itself, or no longer offered.
  for (const remembered of [
    { providerId: "claude", modelId: "opus" },
    { providerId: "codex", modelId: "gone" },
    { providerId: "gone", modelId: "x" },
  ]) {
    assert.equal(
      pickSecondOpinionChoice([claude, codex], source, remembered).providerId,
      "codex",
    );
  }
  // One provider only: another of its models, or the same one as a last resort.
  assert.deepEqual(pickSecondOpinionChoice([claude], source, null), {
    providerId: "claude",
    modelId: "sonnet",
  });
  assert.deepEqual(pickSecondOpinionChoice([claude], { provider: "claude", model: "sonnet" }, null), {
    providerId: "claude",
    modelId: "opus",
  });
  assert.deepEqual(
    pickSecondOpinionChoice([provider("solo", ["only"])], { provider: "solo", model: "only" }, null),
    { providerId: "solo", modelId: "only" },
  );
  assert.equal(pickSecondOpinionChoice([], source, null), null);
});

test("splitUi transitions handle compare, focus, swap, and equality cleanly", () => {
  const a = { agentId: "a", hostId: "pc" };
  const b = { agentId: "b", hostId: "pc" };
  const c = { agentId: "c", hostId: "vps" };

  assert.equal(sameSplitUi(DEFAULT_SPLIT_UI, { ...DEFAULT_SPLIT_UI }), true);

  // Comparing an anchor outside the pair previews it on the left and opens the right picker.
  const outside = splitUiForCompare({ left: a, right: b }, c, "pc");
  assert.deepEqual(outside, {
    picking: "right",
    compareSession: { anchor: c, anchorSide: "left", pickSide: "right" },
    activeSide: "right",
    maximized: null,
  });

  // Comparing the right slot anchors right and opens the left picker.
  const fromRight = splitUiForCompare({ left: a, right: { agentId: "b" } }, b, "pc");
  assert.deepEqual(fromRight, {
    picking: "left",
    compareSession: { anchor: b, anchorSide: "right", pickSide: "left" },
    activeSide: "left",
    maximized: null,
  });
  assert.equal(sameSplitUi(outside, fromRight), false);

  // Focus clears any active compare session and maximized state.
  assert.deepEqual(splitUiForFocus("right", true), {
    picking: "right",
    compareSession: null,
    activeSide: "right",
    maximized: null,
  });
  assert.deepEqual(splitUiForFocus("left", false), {
    picking: null,
    compareSession: null,
    activeSide: "left",
    maximized: null,
  });

  // Swap flips activeSide and maximized together.
  assert.deepEqual(
    splitUiAfterSwap({ picking: null, compareSession: null, activeSide: "left", maximized: "left" }),
    { picking: null, compareSession: null, activeSide: "right", maximized: "right" },
  );
  assert.deepEqual(
    splitUiAfterSwap({ picking: null, compareSession: null, activeSide: "right", maximized: null }),
    { picking: null, compareSession: null, activeSide: "left", maximized: null },
  );
});

test("bridge channels publish split state and read sidebar host badges cleanly", () => {
  // Channel 2: paseo-split-view/state@1
  assert.deepEqual(getSplitPublishedState(), INACTIVE_SPLIT_STATE);
  let stateNotifies = 0;
  const unsubState = subscribeSplitPublishedState(() => {
    stateNotifies += 1;
  });

  const pubA = createSplitStatePublisher();
  const pubB = createSplitStatePublisher();
  const activeState = {
    active: true,
    orientation: "horizontal",
    left: { agentId: "a1", hostId: "pc", workspaceKey: "pc:w1" },
    right: { agentId: "a2", hostId: "vps", workspaceKey: "vps:w2" },
  };
  pubA.update(activeState);
  assert.equal(stateNotifies, 1);
  assert.deepEqual(getSplitPublishedState(), activeState);

  // Structural equality avoids redundant notifications.
  pubA.update({ ...activeState, left: { ...activeState.left }, right: { ...activeState.right } });
  assert.equal(stateNotifies, 1);

  // An inactive second source does not mask the active one.
  pubB.update(INACTIVE_SPLIT_STATE);
  assert.deepEqual(getSplitPublishedState(), activeState);
  assert.equal(stateNotifies, 1);

  // Removing the active source falls back cleanly to inactive.
  pubA.remove();
  assert.deepEqual(getSplitPublishedState(), INACTIVE_SPLIT_STATE);
  assert.equal(stateNotifies, 2);
  pubB.remove();
  unsubState();

  // Channel 1: paseo-sidebar/hosts@1 reader handles load-order & external updates
  assert.equal(getSidebarHostStyles().size, 0);
  let hostNotifies = 0;
  const unsubHosts = subscribeSidebarHostStyles(() => {
    hostNotifies += 1;
  });
  const channel = globalThis[Symbol.for("paseo-sidebar/hosts@1")];
  const nextHosts = new Map([["pc", { icon: "Laptop", color: "#6f93d8" }]]);
  channel.snapshot = nextHosts;
  for (const fn of channel.listeners) fn();
  assert.equal(hostNotifies, 1);
  assert.deepEqual(getSidebarHostStyles().get("pc"), { icon: "Laptop", color: "#6f93d8" });
  // Cleanup global channel back to empty for test hygiene.
  channel.snapshot = new Map();
  unsubHosts();
});

test("sortPickerGroups follows active sortBy and keeps pinned projects on top", () => {
  const groups = [
    { key: "pc:split", title: "Split View" },
    { key: OTHER_PROJECT_KEY, title: "Other" },
    { key: "pc:alpha", title: "Alpha" },
    { key: "pc:zeta", title: "Zeta" },
  ];

  // Recent mode preserves incoming recency order (including active __other__).
  assert.deepEqual(
    sortPickerGroups(groups, { sortBy: "recent" }).map((g) => g.key),
    ["pc:split", OTHER_PROJECT_KEY, "pc:alpha", "pc:zeta"],
  );

  // Recent mode puts pinned projects first, preserving recency order within pinned & unpinned.
  assert.deepEqual(
    sortPickerGroups(groups, {
      sortBy: "recent",
      pinnedKeys: new Set(["pc:zeta", "pc:alpha", OTHER_PROJECT_KEY]),
    }).map((g) => g.key),
    ["pc:alpha", "pc:zeta", "pc:split", OTHER_PROJECT_KEY],
  );

  // Title mode sorts A–Z, keeps pinned first (A–Z), and keeps __other__ at the bottom.
  assert.deepEqual(
    sortPickerGroups(groups, {
      sortBy: "title",
      pinnedKeys: new Set(["pc:zeta"]),
    }).map((g) => g.key),
    ["pc:zeta", "pc:alpha", "pc:split", OTHER_PROJECT_KEY],
  );
});

test("sortProjectOptions orders filter pills by pinned, recency rank, then label", () => {
  const options = [
    { key: "pc:alpha", label: "Alpha" },
    { key: "pc:mid", label: "Mid" },
    { key: "pc:split", label: "Split View" },
    { key: "pc:idle", label: "Idle" },
  ];
  const recencyRank = new Map([
    ["pc:split", 0],
    ["pc:mid", 1],
  ]);

  assert.deepEqual(
    sortProjectOptions(options, { sortBy: "recent", recencyRank }).map((o) => o.key),
    ["pc:split", "pc:mid", "pc:alpha", "pc:idle"],
  );

  assert.deepEqual(
    sortProjectOptions(options, {
      sortBy: "recent",
      pinnedKeys: new Set(["pc:idle"]),
      recencyRank,
    }).map((o) => o.key),
    ["pc:idle", "pc:split", "pc:mid", "pc:alpha"],
  );

  assert.deepEqual(
    sortProjectOptions(options, {
      sortBy: "title",
      pinnedKeys: new Set(["pc:split"]),
      recencyRank,
    }).map((o) => o.key),
    ["pc:split", "pc:alpha", "pc:idle", "pc:mid"],
  );
});

test("pinned projects and collapsed groups helpers validate, toggle, cap, and batch cleanly", () => {
  assert.equal(normalizeProjectKey(" pc:p1 "), "pc:p1");
  assert.equal(normalizeProjectKey(OTHER_PROJECT_KEY), null);
  assert.equal(normalizeProjectKey("   "), null);
  assert.equal(normalizeGroupCollapseKey(`project:${OTHER_PROJECT_KEY}`), `project:${OTHER_PROJECT_KEY}`);

  let pinned = [];
  pinned = togglePinnedProject(pinned, "pc:s");
  assert.deepEqual(pinned, ["pc:s"]);
  // Rejects __other__ without mutating reference.
  assert.equal(togglePinnedProject(pinned, OTHER_PROJECT_KEY), pinned);
  pinned = togglePinnedProject(pinned, "pc:a");
  assert.deepEqual(pinned, ["pc:a", "pc:s"]);
  pinned = togglePinnedProject(pinned, "pc:s");
  assert.deepEqual(pinned, ["pc:a"]);

  let collapsed = [];
  collapsed = toggleCollapsedGroup(collapsed, "host:pc");
  assert.deepEqual(collapsed, ["host:pc"]);
  // Collapsing project groups preserves host group collapse state.
  collapsed = setCollapsedGroupsForKeys(collapsed, ["project:pc:a", "project:pc:b"], true);
  assert.deepEqual(collapsed, ["project:pc:a", "project:pc:b", "host:pc"]);
  // No-op collapse returns the same reference.
  assert.equal(setCollapsedGroupsForKeys(collapsed, ["project:pc:a"], true), collapsed);
  // Expanding only project groups keeps host:pc collapsed.
  collapsed = setCollapsedGroupsForKeys(collapsed, ["project:pc:a", "project:pc:b"], false);
  assert.deepEqual(collapsed, ["host:pc"]);
  assert.equal(setCollapsedGroupsForKeys(collapsed, ["project:pc:a"], false), collapsed);
  assert.equal(sameStringList(collapsed, ["host:pc"]), true);

  // Caps are enforced.
  let manyPinned = [];
  for (let i = 0; i < MAX_PINNED_PROJECTS + 5; i++) {
    manyPinned = togglePinnedProject(manyPinned, `pc:p${i}`);
  }
  assert.equal(manyPinned.length, MAX_PINNED_PROJECTS);

  const manyVisible = Array.from({ length: MAX_COLLAPSED_GROUPS + 10 }, (_, i) => `project:p${i}`);
  assert.equal(setCollapsedGroupsForKeys([], manyVisible, true).length, MAX_COLLAPSED_GROUPS);
});

test("createSplitStoreCore persists pinnedProjects and collapsedGroups with hydration merge", () => {
  const events = [];
  const store = createSplitStoreCore((changes) => events.push(changes));

  // Pre-hydration pin survives hydration while untouched saved collapsedGroups are restored.
  assert.equal(store.togglePinProject("pc:split"), true);
  store.hydrate({
    left: null,
    leftHost: null,
    right: null,
    rightHost: null,
    ratio: 0.5,
    verticalRatio: 0.5,
    orientation: "horizontal",
    leftComposer: "full",
    rightComposer: "full",
    groupBy: "project",
    sortBy: "recent",
    showSubagents: true,
    showPreview: true,
    showTimestamps: true,
    recentPairs: [],
    pinnedPairs: [],
    pinnedProjects: ["pc:other"],
    collapsedGroups: ["project:pc:old"],
  });
  assert.deepEqual(store.getPinnedProjects(), ["pc:split"]);
  assert.deepEqual(store.getCollapsedGroups(), ["project:pc:old"]);

  assert.equal(store.toggleCollapseGroup("project:pc:old"), false);
  assert.deepEqual(store.getCollapsedGroups(), []);
  store.setGroupsCollapsed(["project:pc:a", "project:pc:b"], true);
  assert.deepEqual(store.getCollapsedGroups(), ["project:pc:a", "project:pc:b"]);

  const payload = store.toSettingsPayload();
  assert.deepEqual(payload.pinnedProjects, ["pc:split"]);
  assert.deepEqual(payload.collapsedGroups, ["project:pc:a", "project:pc:b"]);
  assert.equal(payload.groupSortBy, "recent");
  assert.equal(store.matchesSaved(payload), true);
  assert.ok(events.some((e) => e.pinnedProjects));
  assert.ok(events.some((e) => e.collapsedGroups));

  store.setPickerPrefs({ groupSortBy: "urgency", sortBy: "title" });
  assert.equal(store.getPickerPrefs().groupSortBy, "urgency");
  assert.equal(store.getPickerPrefs().sortBy, "title");
  assert.equal(store.toSettingsPayload().groupSortBy, "urgency");
});

test("compareAgentUrgency ranks permission > error > attention > running > idle, then recency", () => {
  const mk = (id, status, requiresAttention, attentionReason, lastActivityAt) => ({
    id,
    status,
    requiresAttention,
    attentionReason,
    lastActivityAt,
  });
  const agents = [
    mk("idle-new", "idle", false, null, "2026-12-23T22:00:00Z"),
    mk("running", "running", false, null, "2026-12-23T21:00:00Z"),
    mk("finished", "idle", true, "finished", "2026-12-23T20:00:00Z"),
    mk("err-old", "error", false, null, "2026-12-23T19:00:00Z"),
    mk("err-new", "idle", true, "error", "2026-12-23T21:30:00Z"),
    mk("perm", "idle", true, "permission", "2026-12-23T18:00:00Z"),
  ];
  assert.equal(agentUrgencyPriority(agents[5]), 0);
  assert.equal(agentUrgencyPriority(agents[4]), 1);
  assert.equal(agentUrgencyPriority(agents[2]), 2);
  assert.equal(agentUrgencyPriority(agents[1]), 3);
  assert.equal(agentUrgencyPriority(agents[0]), 4);

  const ordered = [...agents].sort(compareAgentUrgency).map((a) => a.id);
  assert.deepEqual(ordered, ["perm", "err-new", "err-old", "finished", "running", "idle-new"]);
});

test("matchesPeriodFilter checks local calendar cutoffs accurately", () => {
  const now = new Date(2026, 11, 23, 15, 30, 0).getTime();
  const todayMorning = new Date(2026, 11, 23, 0, 5, 0).toISOString();
  const yesterday = new Date(2026, 11, 22, 23, 55, 0).toISOString();
  const sixDaysAgo = new Date(2026, 11, 17, 1, 0, 0).toISOString();
  const tenDaysAgo = new Date(2026, 11, 13, 12, 0, 0).toISOString();
  const fortyDaysAgo = new Date(2026, 10, 10, 12, 0, 0).toISOString();

  assert.equal(matchesPeriodFilter(fortyDaysAgo, "all", now), true);
  assert.equal(matchesPeriodFilter(todayMorning, "today", now), true);
  assert.equal(matchesPeriodFilter(yesterday, "today", now), false);
  assert.equal(matchesPeriodFilter(sixDaysAgo, "week", now), true);
  assert.equal(matchesPeriodFilter(tenDaysAgo, "week", now), false);
  assert.equal(matchesPeriodFilter(tenDaysAgo, "month", now), true);
  assert.equal(matchesPeriodFilter(fortyDaysAgo, "month", now), false);
  assert.equal(matchesPeriodFilter("not-a-date", "today", now), false);
  assert.equal(matchesPeriodFilter(null, "today", now), false);
});

test("sortPickerGroups respects separate orderRank for urgency/recent independent of conversation sort", () => {
  const groups = [
    { key: "pc:alpha", title: "Alpha" },
    { key: "pc:beta", title: "Beta" },
    { key: "pc:sodia", title: "Sodia" },
  ];
  const urgencyRank = new Map([
    ["pc:sodia", 0],
    ["pc:alpha", 1],
    ["pc:beta", 2],
  ]);
  assert.deepEqual(
    sortPickerGroups(groups, { sortBy: "urgency", orderRank: urgencyRank }).map((g) => g.key),
    ["pc:sodia", "pc:alpha", "pc:beta"],
  );
  // Pinned projects still stay above urgent unpinned ones.
  assert.deepEqual(
    sortPickerGroups(groups, {
      sortBy: "urgency",
      pinnedKeys: new Set(["pc:beta"]),
      orderRank: urgencyRank,
    }).map((g) => g.key),
    ["pc:beta", "pc:sodia", "pc:alpha"],
  );
});

test("selectInlinePairs caps inline pairs while prioritizing pinned pairs and reporting overflow", () => {
  const mk = (a, b) => ({ left: { agentId: a, hostId: "h1" }, right: { agentId: b, hostId: "h1" } });
  const pinned = [mk("a1", "a2"), mk("b1", "b2")];
  const recent = [mk("a2", "a1"), mk("c1", "c2"), mk("d1", "d2")];

  const capped = selectInlinePairs(pinned, recent, "h1", MAX_INLINE_PAIRS);
  assert.equal(capped.pinned.length, 2);
  assert.equal(capped.recent.length, 1);
  assert.equal(capped.recent[0].left.agentId, "c1");
  assert.equal(capped.totalCount, 4);
  assert.equal(capped.overflowCount, 1);

  const allPinnedCap = selectInlinePairs([mk("p1", "p2"), mk("p3", "p4"), mk("p5", "p6"), mk("p7", "p8")], recent, "h1", 3);
  assert.equal(allPinnedCap.pinned.length, 3);
  assert.equal(allPinnedCap.recent.length, 0);
  assert.equal(allPinnedCap.totalCount, 7);
  assert.equal(allPinnedCap.overflowCount, 4);
});

test("selectVisibleProjectPills caps collapsed pills while keeping the selected project visible", () => {
  const projects = Array.from({ length: 9 }, (_, i) => ({ key: `p${i}`, label: `Project ${i}` }));
  const collapsed = selectVisibleProjectPills(projects, null, false, MAX_COLLAPSED_PROJECT_PILLS);
  assert.equal(collapsed.visible.length, MAX_COLLAPSED_PROJECT_PILLS);
  assert.equal(collapsed.hiddenCount, 3);

  const withHiddenActive = selectVisibleProjectPills(projects, "p8", false, MAX_COLLAPSED_PROJECT_PILLS);
  assert.equal(withHiddenActive.visible.length, MAX_COLLAPSED_PROJECT_PILLS);
  assert.equal(withHiddenActive.visible.some((p) => p.key === "p8"), true);
  assert.equal(withHiddenActive.hiddenCount, 3);

  const expanded = selectVisibleProjectPills(projects, "p8", true, MAX_COLLAPSED_PROJECT_PILLS);
  assert.equal(expanded.visible.length, 9);
  assert.equal(expanded.hiddenCount, 0);
});

test("formatSlotSubtitle leads with urgent statuses and samePickerFilters compares cleanly", () => {
  assert.equal(
    formatSlotSubtitle({
      place: "paseo-split-view",
      host: "ASUS-TUF",
      status: "Waiting for your reply",
      statusFirst: true,
      agentTitle: "Audit UX",
    }),
    "Waiting for your reply · paseo-split-view · ASUS-TUF · Audit UX",
  );
  assert.equal(
    formatSlotSubtitle({
      place: "paseo-split-view",
      host: "ASUS-TUF",
      status: "Done",
      statusFirst: false,
      agentTitle: "Audit UX",
    }),
    "paseo-split-view · ASUS-TUF · Done · Audit UX",
  );
  assert.equal(samePickerFilters(DEFAULT_PICKER_FILTERS, { ...DEFAULT_PICKER_FILTERS }), true);
  assert.equal(
    samePickerFilters(DEFAULT_PICKER_FILTERS, { ...DEFAULT_PICKER_FILTERS, pinnedOnly: true }),
    false,
  );
});

test("countModalFilters and clearModalFilters exclude the inline device tab", () => {
  const hostOnly = { ...DEFAULT_PICKER_FILTERS, hostId: "srv_a" };
  assert.equal(countModalFilters(hostOnly), 0);

  const combined = {
    hostId: "srv_a",
    project: "pc:split",
    providers: ["claude", "codex"],
    labels: ["urgent"],
    status: "attention",
    period: "week",
    pinnedOnly: true,
  };
  assert.equal(countModalFilters(combined), 7);
  assert.deepEqual(clearModalFilters(combined), hostOnly);
});

test("toggleListValue adds and removes providers in a stable order", () => {
  const both = toggleListValue(toggleListValue([], "codex"), "claude");
  assert.deepEqual(both, ["claude", "codex"]);
  assert.equal(
    samePickerFilters(
      { ...DEFAULT_PICKER_FILTERS, providers: both },
      { ...DEFAULT_PICKER_FILTERS, providers: toggleListValue(["claude"], "codex") },
    ),
    true,
  );
  assert.deepEqual(toggleListValue(both, "claude"), ["codex"]);
  assert.deepEqual(toggleListValue(["codex"], "codex"), []);
});

test("the label filter keeps workspaces carrying at least one chosen label", () => {
  assert.equal(matchesLabelFilter([], []), true);
  assert.equal(matchesLabelFilter([], ["bug"]), false);
  assert.equal(matchesLabelFilter(["bug", "client"], ["client", "urgent"]), true);
  assert.equal(matchesLabelFilter(["bug"], ["client", "urgent"]), false);
  assert.equal(
    samePickerFilters(DEFAULT_PICKER_FILTERS, { ...DEFAULT_PICKER_FILTERS, labels: ["bug"] }),
    false,
  );
});

test("labelFilterOptions sorts labels and keeps a chosen one that left the scope", () => {
  assert.deepEqual(labelFilterOptions([], []), []);
  assert.deepEqual(labelFilterOptions(["urgent", "Client", "bug"], []), ["bug", "Client", "urgent"]);
  assert.deepEqual(labelFilterOptions(["urgent"], ["bug", "urgent"]), ["bug", "urgent"]);
});

test("a project conversation keeps Paseo's default unless a git project asks for a worktree", () => {
  const git = { id: "prj_1", rootPath: "C:\\dev\\app", kind: "git" };
  assert.equal(projectWorkspaceInput(git, "directory"), undefined);
  assert.deepEqual(projectWorkspaceInput(git, "worktree"), {
    source: { kind: "worktree", cwd: git.rootPath, projectId: "prj_1", action: "branch-off" },
  });
  for (const kind of ["non_git", "directory"]) {
    assert.equal(canChooseIsolation(kind), false);
    assert.equal(projectWorkspaceInput({ ...git, kind }, "worktree"), undefined);
  }
  assert.equal(canChooseIsolation(undefined), false);
});

test("conversationSortLabel and compareTitleLabels sort by displayed title naturally", () => {
  const workspaceLabels = new Map([
    ["ws:solo", "Beta Workspace"],
    ["ws:shared", "Alpha Workspace"],
  ]);
  const sharedWorkspaceKeys = new Set(["ws:shared"]);

  assert.equal(
    conversationSortLabel(
      { title: "Agent note", parentAgentId: null, workspaceKey: "ws:solo" },
      workspaceLabels,
      sharedWorkspaceKeys,
    ),
    "Beta Workspace",
  );
  assert.equal(
    conversationSortLabel(
      { title: "Fix issue 2", parentAgentId: null, workspaceKey: "ws:shared" },
      workspaceLabels,
      sharedWorkspaceKeys,
    ),
    "Fix issue 2",
  );
  assert.equal(
    conversationSortLabel(
      { title: "Subagent research", parentAgentId: "parent-1", workspaceKey: "ws:solo" },
      workspaceLabels,
      sharedWorkspaceKeys,
    ),
    "Subagent research",
  );

  const ordered = ["Éclair", "alpha 10", "alpha 2", "beta"].sort(compareTitleLabels);
  assert.deepEqual(ordered, ["alpha 2", "alpha 10", "beta", "Éclair"]);
});

test("a veil keeps the theme's own color, whatever way it is written", () => {
  assert.equal(veil("#1a1a1e", 0.06, "x"), "rgba(26, 26, 30, 0.06)");
  assert.equal(veil("#FFF", 0.1, "x"), "rgba(255, 255, 255, 0.1)");
  assert.equal(veil("rgb(250, 250, 250)", 0.1, "x"), "rgba(250, 250, 250, 0.1)");
  assert.equal(veil("hsl(0 0% 0%)", 0.1, "fallback"), "fallback");
});

test("workspace label colors follow Paseo 0.23.0 light/dark pill rules", () => {
  assert.equal(isWorkspaceLabelColor("violet"), true);
  assert.equal(isWorkspaceLabelColor("none"), false);
  assert.equal(isWorkspaceLabelColor(null), false);

  assert.equal(isDarkAppearance({ appearance: "dark", colors: { surface0: "#ffffff" } }), true);
  assert.equal(isDarkAppearance({ appearance: "light", colors: { surface0: "#000000" } }), false);
  assert.equal(isDarkAppearance({ colors: { surface0: "#141418" } }), true);
  assert.equal(isDarkAppearance({ colors: { surface0: "#f8f8fa" } }), false);

  assert.equal(labelForeground("blue", false), "#39649e");
  assert.equal(labelForeground("blue", true), "#7ba1d5");
  assert.deepEqual(labelPillColors("emerald", false, false), {
    foreground: "#3e6e5d",
    background: "#3e6e5d1f",
    border: "transparent",
  });
  assert.deepEqual(labelPillColors("emerald", true, true), {
    foreground: "#6cae96",
    background: "#6cae9629",
    border: "#6cae96",
  });
});

test("agentUrgencyPriority ranks pendingPermissions at highest urgency even without attentionReason", () => {
  const waiting = {
    id: "a",
    status: "running",
    requiresAttention: false,
    attentionReason: null,
    pendingPermissions: [{ id: "perm-1" }],
    lastActivityAt: "2026-12-29T10:00:00Z",
  };
  const errored = {
    id: "b",
    status: "error",
    requiresAttention: true,
    attentionReason: "error",
    lastActivityAt: "2026-12-29T11:00:00Z",
  };
  assert.equal(compareAgentUrgency(waiting, errored) < 0, true);
});

test("shared code never imports client-only modules, which Paseo refuses to build", () => {
  const dir = path.join(rootDir, "shared");
  for (const file of fs.readdirSync(dir)) {
    const source = fs.readFileSync(path.join(dir, file), "utf8");
    assert.doesNotMatch(source, /from "@getpaseo\/plugin\/client/, file);
  }
});
