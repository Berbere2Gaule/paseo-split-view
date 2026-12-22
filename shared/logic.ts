export const MIN_RATIO = 0.2;
export const MAX_RATIO = 0.8;
export const DEFAULT_RATIO = 0.5;

export interface SplitRatios {
  horizontal: number;
  vertical: number;
}

export const DEFAULT_RATIOS: SplitRatios = {
  horizontal: DEFAULT_RATIO,
  vertical: DEFAULT_RATIO,
};

export function sameRatios(a: SplitRatios, b: SplitRatios): boolean {
  return a.horizontal === b.horizontal && a.vertical === b.vertical;
}

export const GROUP_BY_VALUES = ["none", "project", "host"] as const;
export type GroupBy = (typeof GROUP_BY_VALUES)[number];

/** Legacy values accepted when loading settings from older releases. */
export const LEGACY_GROUP_BY_VALUES = ["none", "workspace", "project", "host"] as const;

export function normalizeSavedGroupBy(value: string): GroupBy {
  if (value === "workspace" || value === "project") return "project";
  if (value === "host") return "host";
  return "none";
}

export const SORT_BY_VALUES = ["recent", "title"] as const;
export type SortBy = (typeof SORT_BY_VALUES)[number];

export const ORIENTATION_VALUES = ["horizontal", "vertical"] as const;
export type SplitOrientation = (typeof ORIENTATION_VALUES)[number];
export const DEFAULT_ORIENTATION: SplitOrientation = "horizontal";

/** "full" shows Paseo's normal composer; "watch" hides the composer while keeping permissions interactive. */
export const COMPOSER_MODE_VALUES = ["full", "watch"] as const;
export type ComposerMode = (typeof COMPOSER_MODE_VALUES)[number];
export const DEFAULT_COMPOSER_MODE: ComposerMode = "full";

export interface ComposerModes {
  left: ComposerMode;
  right: ComposerMode;
}

export const DEFAULT_COMPOSER_MODES: ComposerModes = {
  left: DEFAULT_COMPOSER_MODE,
  right: DEFAULT_COMPOSER_MODE,
};

export function nextComposerMode(mode: ComposerMode): ComposerMode {
  return mode === "full" ? "watch" : "full";
}

export function composerPropFor(mode: ComposerMode): false | undefined {
  return mode === "watch" ? false : undefined;
}

/**
 * Effective `AgentChat` composer prop: hides the composer whenever a pane is invisible so Paseo
 * does not automatically clear `finished` / `error` attention alerts on hidden conversations.
 */
export function effectiveComposerProp(mode: ComposerMode, hidden: boolean): false | undefined {
  return hidden || mode === "watch" ? false : undefined;
}

export function sameComposerModes(a: ComposerModes, b: ComposerModes): boolean {
  return a.left === b.left && a.right === b.right;
}

export interface PickerPrefs {
  groupBy: GroupBy;
  sortBy: SortBy;
  showSubagents: boolean;
  showPreview: boolean;
  showTimestamps: boolean;
}

export const DEFAULT_PICKER_PREFS: PickerPrefs = {
  groupBy: "none",
  sortBy: "recent",
  showSubagents: true,
  showPreview: true,
  showTimestamps: true,
};

export type Side = "left" | "right";
export const SIDES: readonly Side[] = ["left", "right"];

/**
 * Where a conversation can be sent. Stored sides stay "left" / "right" (first / second); a
 * placement also picks the layout, so "top" is the first side of a stacked split view.
 */
export type Placement = "left" | "right" | "top" | "bottom";
export const PLACEMENTS: readonly Placement[] = ["left", "right", "top", "bottom"];

export function placementSide(placement: Placement): Side {
  return placement === "left" || placement === "top" ? "left" : "right";
}

export function placementOrientation(placement: Placement): SplitOrientation {
  return placement === "left" || placement === "right" ? "horizontal" : "vertical";
}

/** Where a stored side shows on screen in a layout: the inverse of the two functions above. */
export function sidePlacement(side: Side, orientation: SplitOrientation): Placement {
  if (orientation === "vertical") return side === "left" ? "top" : "bottom";
  return side;
}

export interface AgentTarget {
  agentId: string;
  /** Host (serverId) owning this agent. Null/undefined falls back to the plugin's host. */
  hostId?: string | null;
}

export interface Slots {
  left: AgentTarget | null;
  right: AgentTarget | null;
}

const MAX_ID_LENGTH = 256;

function cleanId(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_ID_LENGTH) return null;
  return trimmed;
}

export function normalizeTarget(target: AgentTarget | null | undefined): AgentTarget | null {
  const agentId = cleanId(target?.agentId);
  if (!agentId) return null;
  const hostId = cleanId(target?.hostId);
  return hostId ? { agentId, hostId } : { agentId };
}

export function sameTarget(
  a: AgentTarget | null,
  b: AgentTarget | null,
  fallbackHostId?: string,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const hostA = a.hostId || fallbackHostId || null;
  const hostB = b.hostId || fallbackHostId || null;
  return a.agentId === b.agentId && hostA === hostB;
}

/** Unique key for matching a slot against an AgentRef in the picker. */
export function targetKey(target: AgentTarget, fallbackHostId: string): string {
  return `${target.hostId || fallbackHostId}:${target.agentId}`;
}

export function targetHostId(target: AgentTarget, fallbackHostId: string): string {
  return target.hostId || fallbackHostId;
}

export function other(side: Side): Side {
  return side === "left" ? "right" : "left";
}

export function clampRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return DEFAULT_RATIO;
  const clamped = Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
  return Math.round(clamped * 1000) / 1000;
}

/**
 * Clamps a split ratio for an available viewport dimension, subtracting the divider thickness so
 * each pane keeps at least `minPane` usable pixels when the container is large enough.
 */
export function clampRatioForSize(
  ratio: number,
  totalSize: number,
  minPane: number,
  dividerSize = 0,
): number {
  const usable = Math.max(0, totalSize - dividerSize);
  const edge = usable > 0 ? Math.min(0.5, Math.max(MIN_RATIO, minPane / usable)) : MIN_RATIO;
  const bounded = Math.min(Math.max(Number.isFinite(ratio) ? ratio : DEFAULT_RATIO, edge), Math.min(MAX_RATIO, 1 - edge));
  return Math.round(bounded * 1000) / 1000;
}

/** Lowercase, without accents, null-safe for search across Paseo 0.21 and 0.22+ snapshots. */
export function fold(text: string | null | undefined): string {
  if (typeof text !== "string" || !text) return "";
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function samePickerPrefs(a: PickerPrefs, b: PickerPrefs): boolean {
  return (
    a.groupBy === b.groupBy &&
    a.sortBy === b.sortBy &&
    a.showSubagents === b.showSubagents &&
    a.showPreview === b.showPreview &&
    a.showTimestamps === b.showTimestamps
  );
}

export interface PairWithModes extends Slots {
  composer: ComposerModes;
}

/**
 * Unified transition for placing, swapping, or clearing a conversation in the split pair.
 * Enforces all invariants consistently across picker, header menu, and actions:
 * - A conversation never occupies both sides.
 * - Moving or swapping an existing conversation moves its composer mode with it.
 * - Putting a new conversation on an occupied side when the other side is empty shifts the
 *   previous conversation (and its composer mode) to the empty side.
 * - A newly placed conversation starts with `DEFAULT_COMPOSER_MODE`.
 */
export function assignAgent(
  slots: Slots,
  composer: ComposerModes,
  target: AgentTarget | null,
  side: Side,
  fallbackHostId?: string,
): PairWithModes {
  const opposite = other(side);
  const normalized = normalizeTarget(target);
  if (!normalized) {
    return {
      left: side === "left" ? null : slots.left,
      right: side === "right" ? null : slots.right,
      composer: {
        left: side === "left" ? DEFAULT_COMPOSER_MODE : composer.left,
        right: side === "right" ? DEFAULT_COMPOSER_MODE : composer.right,
      },
    };
  }

  // Already on the requested side: preserve existing mode.
  if (sameTarget(slots[side], normalized, fallbackHostId)) {
    return {
      left: side === "left" ? normalized : slots.left,
      right: side === "right" ? normalized : slots.right,
      composer: { ...composer },
    };
  }

  const nextSlots: Slots = { left: slots.left, right: slots.right };
  const nextComposer: ComposerModes = { ...composer };

  // Currently on the opposite side: move it (and its composer mode) to `side`, swapping if `side` was occupied.
  if (sameTarget(slots[opposite], normalized, fallbackHostId)) {
    const previous = slots[side];
    const previousMode = composer[side];
    const movedMode = composer[opposite];
    nextSlots[side] = normalized;
    nextComposer[side] = movedMode;
    nextSlots[opposite] = previous;
    nextComposer[opposite] = previous ? previousMode : DEFAULT_COMPOSER_MODE;
    return { ...nextSlots, composer: nextComposer };
  }

  // Brand-new target for the pair.
  const previous = slots[side];
  if (previous && slots[opposite] === null) {
    nextSlots[opposite] = previous;
    nextComposer[opposite] = composer[side];
  }
  nextSlots[side] = normalized;
  nextComposer[side] = DEFAULT_COMPOSER_MODE;
  return { ...nextSlots, composer: nextComposer };
}

/**
 * Puts an agent in one side of the split view. When the other side is empty and this side
 * already showed another conversation, that conversation moves to the empty side, so sending
 * two conversations in a row to the same side still shows them side by side.
 */
export function withAgent(
  slots: Slots,
  target: AgentTarget,
  side: Side,
  fallbackHostId?: string,
): Slots {
  const result = assignAgent(slots, DEFAULT_COMPOSER_MODES, target, side, fallbackHostId);
  return { left: result.left, right: result.right };
}

export interface HydrationDirtyFlags {
  readonly left: boolean;
  readonly right: boolean;
  readonly horizontalRatio: boolean;
  readonly verticalRatio: boolean;
  readonly orientation: boolean;
  readonly leftComposer: boolean;
  readonly rightComposer: boolean;
  readonly prefs: boolean;
  readonly recentPairs: boolean;
}

export interface HydratableLayout {
  readonly left: AgentTarget | null;
  readonly right: AgentTarget | null;
  readonly ratios: SplitRatios;
  readonly orientation: SplitOrientation;
  readonly composer: ComposerModes;
  readonly prefs: PickerPrefs;
  readonly recentPairs: readonly RecentPair[];
}

/**
 * Merges persisted layout into session state side-by-side so a user action taken before settings
 * finish loading never discards the untouched side's saved conversation or preferences.
 */
export function mergeHydratedLayout(
  current: HydratableLayout,
  saved: HydratableLayout,
  dirty: HydrationDirtyFlags,
  fallbackHostId?: string,
): HydratableLayout {
  let left = dirty.left ? current.left : saved.left;
  let right = dirty.right ? current.right : saved.right;
  let leftComposer = dirty.leftComposer ? current.composer.left : saved.composer.left;
  let rightComposer = dirty.rightComposer ? current.composer.right : saved.composer.right;

  // Prevent duplicates if a pre-hydration action placed the other side's saved target on this side.
  if (left && right && sameTarget(left, right, fallbackHostId)) {
    if (dirty.left && !dirty.right) {
      right = null;
      rightComposer = DEFAULT_COMPOSER_MODE;
    } else if (dirty.right && !dirty.left) {
      left = null;
      leftComposer = DEFAULT_COMPOSER_MODE;
    } else {
      right = null;
      rightComposer = DEFAULT_COMPOSER_MODE;
    }
  }

  const mergedRecent = dirty.recentPairs
    ? current.recentPairs.reduceRight(
        (acc, pair) => recordRecentPair(acc, pair.left, pair.right, fallbackHostId),
        saved.recentPairs,
      )
    : saved.recentPairs;

  return {
    left,
    right,
    ratios: {
      horizontal: dirty.horizontalRatio ? current.ratios.horizontal : clampRatio(saved.ratios.horizontal),
      vertical: dirty.verticalRatio ? current.ratios.vertical : clampRatio(saved.ratios.vertical),
    },
    orientation: dirty.orientation ? current.orientation : saved.orientation,
    composer: { left: leftComposer, right: rightComposer },
    prefs: dirty.prefs ? current.prefs : saved.prefs,
    recentPairs: mergedRecent,
  };
}

export interface CompareSession {
  readonly anchor: AgentTarget;
  readonly anchorSide: Side;
  readonly pickSide: Side;
}

/**
 * Starts a non-destructive "Compare with…" session anchored on `anchor`.
 * If `anchor` already occupies a side, it stays there and the picker targets the opposite side.
 * Otherwise `anchor` previews on the left while the previous pair remains untouched in the store
 * until the user commits a second conversation.
 */
export function startCompareSession(
  slots: Slots,
  anchor: AgentTarget,
  fallbackHostId?: string,
): CompareSession | null {
  const normalized = normalizeTarget(anchor);
  if (!normalized) return null;
  if (sameTarget(slots.right, normalized, fallbackHostId)) {
    return { anchor: normalized, anchorSide: "right", pickSide: "left" };
  }
  return { anchor: normalized, anchorSide: "left", pickSide: "right" };
}

/**
 * Resolves the final pair and composer modes when the user confirms a conversation in a
 * "Compare with…" session. Preserves existing composer modes for conversations already in the pair.
 */
export function commitCompareSession(
  previousSlots: Slots,
  previousComposer: ComposerModes,
  session: CompareSession,
  picked: AgentTarget,
  fallbackHostId?: string,
): PairWithModes | null {
  const normalizedPick = normalizeTarget(picked);
  if (!normalizedPick) return null;
  if (sameTarget(session.anchor, normalizedPick, fallbackHostId)) return null;

  const modeOf = (target: AgentTarget): ComposerMode => {
    if (sameTarget(previousSlots.left, target, fallbackHostId)) return previousComposer.left;
    if (sameTarget(previousSlots.right, target, fallbackHostId)) return previousComposer.right;
    return DEFAULT_COMPOSER_MODE;
  };

  const left = session.anchorSide === "left" ? session.anchor : normalizedPick;
  const right = session.anchorSide === "right" ? session.anchor : normalizedPick;
  return {
    left,
    right,
    composer: {
      left: modeOf(left),
      right: modeOf(right),
    },
  };
}

export interface ConversationLabelInput {
  readonly agent: {
    readonly title?: string | null;
    readonly parentAgentId?: string | null;
    readonly parentAgent?: { readonly key: string } | null;
    readonly provider?: string | null;
  } | null | undefined;
  readonly workspace: {
    readonly title?: string | null;
    readonly name?: string | null;
    readonly projectDisplayName?: string | null;
  } | null | undefined;
  readonly hostLabel?: string | null;
  readonly multiHost?: boolean;
  readonly preferAgentTitle?: boolean;
  readonly fallbackTitle: string;
}

export interface ConversationLabels {
  readonly primary: string;
  readonly project: string | null;
  readonly workspaceTitle: string | null;
  readonly host: string | null;
  readonly agentTitle: string | null;
}

/**
 * Adaptive presentation labels for a conversation:
 * - For subagents or when multiple conversations share a workspace (`preferAgentTitle`), leads
 *   with the agent title so sibling sessions are immediately distinguishable, keeping the
 *   workspace title as secondary context.
 * - Otherwise aligns with Paseo's sidebar by leading with the workspace title.
 */
export function computeConversationLabels(input: ConversationLabelInput): ConversationLabels {
  const wsTitle = input.workspace?.title?.trim() || input.workspace?.name?.trim() || null;
  const rawAgentTitle = input.agent?.title?.trim() || null;
  const isSubagent = Boolean(input.agent?.parentAgentId || input.agent?.parentAgent);
  const leadWithAgent = (isSubagent || Boolean(input.preferAgentTitle)) && Boolean(rawAgentTitle);

  const primary = leadWithAgent
    ? rawAgentTitle!
    : (wsTitle ?? rawAgentTitle ?? input.fallbackTitle);
  const rawProject = input.workspace?.projectDisplayName?.trim() || null;
  const project = rawProject && rawProject !== primary ? rawProject : null;
  const workspaceTitle = leadWithAgent && wsTitle && wsTitle !== primary ? wsTitle : null;
  const host = input.multiHost && input.hostLabel ? input.hostLabel : null;
  const agentTitle =
    !leadWithAgent && wsTitle && rawAgentTitle && rawAgentTitle !== wsTitle ? rawAgentTitle : null;

  return { primary, project, workspaceTitle, host, agentTitle };
}

export interface ProjectGroupEntry {
  readonly key: string;
  readonly name: string;
  readonly hostId: string;
}

export interface ProjectOption {
  readonly key: string;
  readonly label: string;
}

/**
 * Builds sorted filter options and display labels for project groups keyed by ProjectRef.
 * When distinct projects on different hosts share the same display name, appends the host label
 * so they remain distinguishable without cluttering unique names.
 */
export function buildProjectLabels(
  entries: readonly ProjectGroupEntry[],
  hostLabels: ReadonlyMap<string, string>,
): {
  options: ProjectOption[];
  labels: Map<string, string>;
} {
  const hostsByName = new Map<string, Set<string>>();
  for (const entry of entries) {
    const normalized = entry.name.trim().toLocaleLowerCase();
    let hosts = hostsByName.get(normalized);
    if (!hosts) {
      hosts = new Set();
      hostsByName.set(normalized, hosts);
    }
    hosts.add(entry.hostId);
  }

  const labels = new Map<string, string>();
  const options: ProjectOption[] = [];
  for (const entry of entries) {
    const normalized = entry.name.trim().toLocaleLowerCase();
    const collidesAcrossHosts = (hostsByName.get(normalized)?.size ?? 0) > 1;
    const hostLabel = hostLabels.get(entry.hostId) ?? entry.hostId;
    const label = collidesAcrossHosts ? `${entry.name} · ${hostLabel}` : entry.name;
    labels.set(entry.key, label);
    options.push({ key: entry.key, label });
  }
  options.sort((a, b) => a.label.localeCompare(b.label));
  return { options, labels };
}

const KNOWN_PROVIDER_NAMES: Readonly<Record<string, string>> = {
  claude: "Claude",
  codex: "Codex",
  gemini: "Gemini",
  antigravity: "Antigravity",
  opencode: "OpenCode",
  cursor: "Cursor",
  aider: "Aider",
  amp: "Amp",
};

/** Human-readable provider label from a provider ID. */
export function formatProviderName(providerId: string): string {
  const trimmed = providerId.trim();
  if (!trimmed) return "";
  const known = KNOWN_PROVIDER_NAMES[trimmed.toLowerCase()];
  if (known) return known;
  return trimmed
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export interface ProviderModelChoice {
  readonly id: string;
  readonly label: string;
  readonly isDefault?: boolean;
  readonly legacy?: boolean;
  readonly isSelectable?: boolean;
}

export interface RawProviderEntry {
  readonly provider: string;
  readonly status: string;
  readonly enabled: boolean;
  readonly label?: string;
  readonly models?: readonly ProviderModelChoice[];
  readonly shownModels?: readonly string[];
}

export interface ResolvedModel {
  readonly id: string;
  readonly label: string;
}

export interface ResolvedProvider {
  readonly id: string;
  readonly label: string;
  readonly primaryModels: readonly ResolvedModel[];
  readonly extraModels: readonly ResolvedModel[];
  readonly defaultModelId: string;
}

/**
 * Resolves ready, enabled providers and orders their selectable models into primary vs extra/legacy
 * groups while guaranteeing a valid default model ID for `provider/model` agent creation.
 */
export function resolveSelectableProviders(
  entries: readonly RawProviderEntry[],
): ResolvedProvider[] {
  const result: ResolvedProvider[] = [];
  for (const entry of entries) {
    if (!entry.enabled || entry.status !== "ready") continue;
    const selectable = (entry.models ?? []).filter((model) => model.isSelectable !== false && model.id);
    if (selectable.length === 0) continue;

    const byId = new Map<string, ProviderModelChoice>();
    for (const model of selectable) {
      if (!byId.has(model.id)) byId.set(model.id, model);
    }

    const primary: ProviderModelChoice[] = [];
    const primaryIds = new Set<string>();
    const shown = entry.shownModels ?? [];
    if (shown.length > 0) {
      for (const id of shown) {
        const match = byId.get(id);
        if (match && !primaryIds.has(match.id)) {
          primary.push(match);
          primaryIds.add(match.id);
        }
      }
    }
    if (primary.length === 0) {
      for (const model of byId.values()) {
        if (!model.legacy) {
          primary.push(model);
          primaryIds.add(model.id);
        }
      }
    }
    if (primary.length === 0) {
      for (const model of byId.values()) {
        primary.push(model);
        primaryIds.add(model.id);
      }
    }

    const extra: ProviderModelChoice[] = [];
    for (const model of byId.values()) {
      if (!primaryIds.has(model.id)) extra.push(model);
    }
    // Keep current models before legacy ones in the overflow list.
    extra.sort((a, b) => Number(Boolean(a.legacy)) - Number(Boolean(b.legacy)));

    const explicitDefault = [...byId.values()].find((model) => model.isDefault);
    const defaultModel = explicitDefault ?? primary[0] ?? extra[0];
    if (!defaultModel) continue;

    if (!primaryIds.has(defaultModel.id)) {
      primary.unshift(defaultModel);
      const idx = extra.findIndex((model) => model.id === defaultModel.id);
      if (idx >= 0) extra.splice(idx, 1);
    }

    const toResolved = (model: ProviderModelChoice): ResolvedModel => ({
      id: model.id,
      label: model.label?.trim() || model.id,
    });

    result.push({
      id: entry.provider,
      label: entry.label?.trim() || formatProviderName(entry.provider),
      primaryModels: primary.map(toResolved),
      extraModels: extra.map(toResolved),
      defaultModelId: defaultModel.id,
    });
  }
  return result;
}

export interface RecentPair {
  readonly left: AgentTarget;
  readonly right: AgentTarget;
}

export const MAX_RECENT_PAIRS = 3;

export function sameRecentPair(
  a: RecentPair,
  b: RecentPair,
  fallbackHostId?: string,
): boolean {
  return (
    sameTarget(a.left, b.left, fallbackHostId) && sameTarget(a.right, b.right, fallbackHostId)
  );
}

/** True when two pairs represent the same two conversations in either order. */
export function samePairMembers(
  a: RecentPair,
  b: RecentPair,
  fallbackHostId?: string,
): boolean {
  return (
    sameRecentPair(a, b, fallbackHostId) ||
    (sameTarget(a.left, b.right, fallbackHostId) && sameTarget(a.right, b.left, fallbackHostId))
  );
}

export function sameRecentPairs(
  a: readonly RecentPair[],
  b: readonly RecentPair[],
  fallbackHostId?: string,
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!sameRecentPair(a[i], b[i], fallbackHostId)) return false;
  }
  return true;
}

/**
 * Prepends a complete, non-duplicate pair to the recent list, moving any existing matching duo to
 * the front and capping at MAX_RECENT_PAIRS. Returns the original array if nothing changed.
 */
export function recordRecentPair(
  pairs: readonly RecentPair[],
  left: AgentTarget | null,
  right: AgentTarget | null,
  fallbackHostId?: string,
): readonly RecentPair[] {
  const normLeft = normalizeTarget(left);
  const normRight = normalizeTarget(right);
  if (!normLeft || !normRight) return pairs;
  if (sameTarget(normLeft, normRight, fallbackHostId)) return pairs;
  const candidate: RecentPair = { left: normLeft, right: normRight };
  if (pairs.length > 0 && sameRecentPair(pairs[0], candidate, fallbackHostId)) return pairs;
  const filtered = pairs.filter((entry) => !samePairMembers(entry, candidate, fallbackHostId));
  return [candidate, ...filtered].slice(0, MAX_RECENT_PAIRS);
}

export interface TimelineEntryLike {
  readonly item?: {
    readonly type?: string;
    readonly text?: unknown;
  } | null;
}

/** Extracts the latest non-empty assistant reply text from a timeline tail page. */
export function extractLastAssistantMessage(
  entries: readonly TimelineEntryLike[],
): string | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const item = entries[i]?.item;
    if (item?.type !== "assistant_message" || typeof item.text !== "string") continue;
    const trimmed = item.text.trim();
    if (trimmed) return trimmed;
  }
  return null;
}
