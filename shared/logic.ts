import type { PluginAgentSnapshot } from "@getpaseo/plugin";

export const MIN_RATIO = 0.2;
export const MAX_RATIO = 0.8;
export const DEFAULT_RATIO = 0.5;
export const MIN_PANE_WIDTH_WIDE = 300;
export const MIN_PANE_WIDTH_NARROW = 220;
export const NARROW_HORIZONTAL_THRESHOLD = 720;

/** Uses a tighter minimum pane width on narrow tablets/windows so dragging stays unlocked. */
export function minPaneWidthForSize(width: number): number {
  return width > 0 && width < NARROW_HORIZONTAL_THRESHOLD
    ? MIN_PANE_WIDTH_NARROW
    : MIN_PANE_WIDTH_WIDE;
}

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

export const SORT_BY_VALUES = ["recent", "urgency", "title"] as const;
export type SortBy = (typeof SORT_BY_VALUES)[number];

export const PERIOD_FILTER_VALUES = ["all", "today", "week", "month"] as const;
export type PeriodFilter = (typeof PERIOD_FILTER_VALUES)[number];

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
  groupSortBy: SortBy;
  sortBy: SortBy;
  showSubagents: boolean;
  showPreview: boolean;
  showTimestamps: boolean;
}

export const DEFAULT_PICKER_PREFS: PickerPrefs = {
  groupBy: "none",
  groupSortBy: "recent",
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
    a.groupSortBy === b.groupSortBy &&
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
  readonly pinnedPairs: boolean;
  readonly pinnedProjects?: boolean;
  readonly collapsedGroups?: boolean;
}

export interface HydratableLayout {
  readonly left: AgentTarget | null;
  readonly right: AgentTarget | null;
  readonly ratios: SplitRatios;
  readonly orientation: SplitOrientation;
  readonly composer: ComposerModes;
  readonly prefs: PickerPrefs;
  readonly recentPairs: readonly RecentPair[];
  readonly pinnedPairs: readonly RecentPair[];
  readonly pinnedProjects?: readonly string[];
  readonly collapsedGroups?: readonly string[];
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

  const mergedPinned = dirty.pinnedPairs ? current.pinnedPairs : saved.pinnedPairs;
  const mergedPinnedProjects = dirty.pinnedProjects
    ? (current.pinnedProjects ?? [])
    : (saved.pinnedProjects ?? []);
  const mergedCollapsedGroups = dirty.collapsedGroups
    ? (current.collapsedGroups ?? [])
    : (saved.collapsedGroups ?? []);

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
    pinnedPairs: mergedPinned,
    pinnedProjects: mergedPinnedProjects,
    collapsedGroups: mergedCollapsedGroups,
  };
}

export interface CompareSession {
  readonly anchor: AgentTarget;
  readonly anchorSide: Side;
  readonly pickSide: Side;
}

export interface SplitUiState {
  readonly picking: Side | null;
  readonly compareSession: CompareSession | null;
  readonly activeSide: Side;
  readonly maximized: Side | null;
}

export const DEFAULT_SPLIT_UI: SplitUiState = {
  picking: null,
  compareSession: null,
  activeSide: "left",
  maximized: null,
};

export function sameCompareSession(a: CompareSession | null, b: CompareSession | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.anchorSide === b.anchorSide &&
    a.pickSide === b.pickSide &&
    sameTarget(a.anchor, b.anchor)
  );
}

export function sameSplitUi(a: SplitUiState, b: SplitUiState): boolean {
  return (
    a.picking === b.picking &&
    a.activeSide === b.activeSide &&
    a.maximized === b.maximized &&
    sameCompareSession(a.compareSession, b.compareSession)
  );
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

/** Transient split UI state for entering "Compare with…" from any screen or bridge call. */
export function splitUiForCompare(
  slots: Slots,
  anchor: AgentTarget,
  fallbackHostId?: string,
): SplitUiState | null {
  const session = startCompareSession(slots, anchor, fallbackHostId);
  if (!session) return null;
  return {
    picking: session.pickSide,
    compareSession: session,
    activeSide: session.pickSide,
    maximized: null,
  };
}

/**
 * "Compare with…" session to use when a conversation is sent to `side` while one is waiting for its
 * second conversation: the anchor makes room on the other side. Sending the anchor itself only moves it.
 */
export function compareSessionForSend(session: CompareSession, side: Side, isAnchor: boolean): CompareSession {
  const anchorSide = isAnchor ? side : other(side);
  return { anchor: session.anchor, anchorSide, pickSide: other(anchorSide) };
}

/**
 * The conversations on screen. During a "Compare with…" session, the anchor covers its side while the
 * stored pair stays untouched until the user picks a second conversation.
 */
export function displayedSlotsFor(slots: Slots, session: CompareSession | null): Slots {
  if (!session) return slots;
  return {
    left: session.anchorSide === "left" ? session.anchor : slots.left,
    right: session.anchorSide === "right" ? session.anchor : slots.right,
  };
}

/** Paseo's own reference to a workspace. Shared code may not import it from the client SDK. */
type WorkspaceRef = PluginAgentSnapshot["workspace"];

/**
 * Local servers of a workspace, drawn over one side by Easy Browser. Only a cover: the conversation
 * stored under it is untouched, and it is never saved, never in a pair, and never an `AgentTarget`.
 */
export interface SiteLayer {
  readonly side: Side;
  /** Chosen with the site and kept until it is closed, even if the other conversation changes. */
  readonly workspace: WorkspaceRef;
}

/** True when something else is drawn over the site for now: a picker, or a "Compare with…" session. */
export function isSiteCovered(
  site: SiteLayer,
  ui: Pick<SplitUiState, "picking" | "compareSession">,
): boolean {
  return ui.compareSession !== null || ui.picking === site.side;
}

/** The conversations the user can see: the one under a site is not. */
export function visibleSlotsFor(
  slots: Slots,
  session: CompareSession | null,
  site: SiteLayer | null,
): Slots {
  const displayed = displayedSlotsFor(slots, session);
  if (!site || session || displayed[site.side] === null) return displayed;
  return { ...displayed, [site.side]: null };
}

/**
 * The stored pair once a site is chosen from a "Compare with…" session: the anchor is kept on its
 * side. Null when nothing has to change, so that closing the site gives the same pair back.
 */
export function slotsForSite(
  slots: Slots,
  session: CompareSession | null,
  side: Side,
  fallbackHostId?: string,
): Slots | null {
  if (!session || session.pickSide !== side) return null;
  if (sameTarget(slots[session.anchorSide], session.anchor, fallbackHostId)) return null;
  return side === "left"
    ? { left: null, right: session.anchor }
    : { left: session.anchor, right: null };
}

/** Transient split UI state for focusing a side (optionally opening its picker). */
export function splitUiForFocus(side: Side, pick = false): SplitUiState {
  return {
    picking: pick ? side : null,
    compareSession: null,
    activeSide: side,
    maximized: null,
  };
}

/** Transient split UI state after swapping the two sides. */
export function splitUiAfterSwap(ui: SplitUiState): SplitUiState {
  return {
    ...ui,
    activeSide: other(ui.activeSide),
    maximized: ui.maximized ? other(ui.maximized) : null,
  };
}

/** What the split view remembers while the user creates a session in Paseo's own screen. */
export interface PendingNativeSession {
  /** Side the new session is meant for. */
  readonly side: Side;
  /** "Compare with…" session to complete, when the picker was opened for one. */
  readonly compare: CompareSession | null;
  readonly startedAt: number;
  /** `AgentRef.key` of the agents that already existed when the user left. */
  readonly knownAgentKeys: ReadonlySet<string>;
}

export const NATIVE_SESSION_WINDOW_MS = 30 * 60_000;
/** `createdAt` comes from the agent's host, whose clock can differ from this device's. */
export const NATIVE_SESSION_CLOCK_SKEW_MS = 5 * 60_000;

/**
 * True for a root conversation that appeared after the user left for Paseo's native screen.
 * The `createdAt` bound rejects old agents of a host that only finished loading in the meantime.
 */
export function isNewNativeSession(
  agent: {
    readonly key: string;
    readonly createdAt: string;
    readonly status: string;
    readonly background?: boolean;
    readonly parentAgentId?: string | null;
  },
  pending: PendingNativeSession,
  now: number,
): boolean {
  if (now - pending.startedAt > NATIVE_SESSION_WINDOW_MS) return false;
  if (agent.background || agent.parentAgentId || agent.status === "closed") return false;
  if (pending.knownAgentKeys.has(agent.key)) return false;
  const createdAt = Date.parse(agent.createdAt);
  return (
    Number.isFinite(createdAt) && createdAt >= pending.startedAt - NATIVE_SESSION_CLOCK_SKEW_MS
  );
}

/** Filling the awaited side ends the wait; filling the other one outdates its compare anchor. */
export function pendingNativeAfterAssign(
  pending: PendingNativeSession,
  side: Side,
): PendingNativeSession | null {
  if (side === pending.side) return null;
  return pending.compare ? { ...pending, compare: null } : pending;
}

/** The awaited slot changes sides with the conversations when the user swaps them. */
export function pendingNativeAfterSwap(pending: PendingNativeSession): PendingNativeSession {
  return { ...pending, side: other(pending.side), compare: null };
}

/** Side facing `source` now, or `fallback` once `source` has left the pair. */
export function sideFacing(
  slots: Slots,
  source: AgentTarget,
  fallback: Side,
  fallbackHostId?: string,
): Side {
  if (sameTarget(slots.left, source, fallbackHostId)) return "right";
  if (sameTarget(slots.right, source, fallbackHostId)) return "left";
  return fallback;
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

export const OTHER_PROJECT_KEY = "__other__";
export const MAX_PINNED_PROJECTS = 30;
export const MAX_COLLAPSED_GROUPS = 100;

export function normalizeProjectKey(value: string | null | undefined): string | null {
  const clean = cleanId(value);
  if (!clean || clean === OTHER_PROJECT_KEY) return null;
  return clean;
}

export function normalizeGroupCollapseKey(value: string | null | undefined): string | null {
  return cleanId(value);
}

export function sameStringList(a: readonly string[], b: readonly string[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function parseSavedKeys(
  entries: readonly string[] | undefined,
  normalize: (value: string) => string | null,
  max: number,
): string[] {
  if (!entries || entries.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of entries) {
    const clean = normalize(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

/** Toggles a project key in the pinned-projects list, prepending new pins up to MAX_PINNED_PROJECTS. */
export function togglePinnedProject(
  pinned: readonly string[],
  projectKey: string,
): readonly string[] {
  const key = normalizeProjectKey(projectKey);
  if (!key) return pinned;
  if (pinned.includes(key)) {
    return pinned.filter((entry) => entry !== key);
  }
  return [key, ...pinned].slice(0, MAX_PINNED_PROJECTS);
}

/** Toggles a grouped section key in the collapsed-groups list. */
export function toggleCollapsedGroup(
  collapsed: readonly string[],
  groupKey: string,
): readonly string[] {
  const key = normalizeGroupCollapseKey(groupKey);
  if (!key) return collapsed;
  if (collapsed.includes(key)) {
    return collapsed.filter((entry) => entry !== key);
  }
  return [key, ...collapsed].slice(0, MAX_COLLAPSED_GROUPS);
}

/**
 * Collapses or expands all given visible group keys while preserving collapsed state for other
 * grouping modes. Returns the original array reference when nothing changes.
 */
export function setCollapsedGroupsForKeys(
  collapsed: readonly string[],
  visibleKeys: readonly string[],
  collapse: boolean,
): readonly string[] {
  const normalizedVisible: string[] = [];
  const visibleSet = new Set<string>();
  for (const raw of visibleKeys) {
    const key = normalizeGroupCollapseKey(raw);
    if (!key || visibleSet.has(key)) continue;
    visibleSet.add(key);
    normalizedVisible.push(key);
  }
  if (normalizedVisible.length === 0) return collapsed;

  if (!collapse) {
    const next = collapsed.filter((key) => !visibleSet.has(key));
    return next.length === collapsed.length ? collapsed : next;
  }

  const existing = new Set(collapsed);
  const toAdd = normalizedVisible.filter((key) => !existing.has(key));
  if (toAdd.length === 0) return collapsed;
  return [...toAdd, ...collapsed].slice(0, MAX_COLLAPSED_GROUPS);
}

export interface AgentUrgencyFields {
  readonly status: string;
  readonly requiresAttention: boolean;
  readonly attentionReason: string | null;
  readonly pendingPermissions?: readonly unknown[];
  readonly lastActivityAt: string;
}

/**
 * Lower number = more urgent (aligned with Paseo Sidebar+):
 * 0 = permission / input needed, 1 = error, 2 = attention needed, 3 = running/initializing, 4 = idle.
 */
export function agentUrgencyPriority(
  agent: Pick<AgentUrgencyFields, "status" | "requiresAttention" | "attentionReason" | "pendingPermissions">,
): number {
  if ((agent.pendingPermissions?.length ?? 0) > 0 || agent.attentionReason === "permission") return 0;
  if (agent.status === "error" || agent.attentionReason === "error") return 1;
  if (agent.requiresAttention) return 2;
  if (agent.status === "running" || agent.status === "initializing") return 3;
  return 4;
}

/** Sorts agents by urgency priority first, then most recent activity descending. */
export function compareAgentUrgency(a: AgentUrgencyFields, b: AgentUrgencyFields): number {
  const diff = agentUrgencyPriority(a) - agentUrgencyPriority(b);
  if (diff !== 0) return diff;
  if (a.lastActivityAt === b.lastActivityAt) return 0;
  return a.lastActivityAt > b.lastActivityAt ? -1 : 1;
}

/** Local start-of-day cutoff timestamp (ms) for a period filter, or null for `"all"`. */
export function periodCutoffMs(period: PeriodFilter, now: number): number | null {
  if (period === "all") return null;
  const daysAgo = period === "today" ? 0 : period === "week" ? 6 : 29;
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date.getTime();
}

export function matchesPeriodFilter(
  lastActivityAt: string | null | undefined,
  period: PeriodFilter,
  now: number,
): boolean {
  const cutoff = periodCutoffMs(period, now);
  if (cutoff === null) return true;
  if (!lastActivityAt) return false;
  const time = Date.parse(lastActivityAt);
  return !Number.isNaN(time) && time >= cutoff;
}

export function compareTitleLabels(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
}

export function conversationSortLabel(
  agent: {
    readonly title?: string | null;
    readonly parentAgentId?: string | null;
    readonly workspaceKey: string;
  },
  workspaceLabels: ReadonlyMap<string, string>,
  sharedWorkspaceKeys: ReadonlySet<string>,
): string {
  const agentTitle = agent.title?.trim() || "";
  const preferAgent = Boolean(agent.parentAgentId) || sharedWorkspaceKeys.has(agent.workspaceKey);
  if (preferAgent && agentTitle) return agentTitle;
  return workspaceLabels.get(agent.workspaceKey)?.trim() || agentTitle;
}

export interface SortablePickerGroup {
  readonly key: string;
  readonly title: string | null;
}

/**
 * Orders grouped conversation sections:
 * - Pinned projects always come first (never `__other__`).
 * - Under `recent` or `urgency`, sorts by `orderRank` when provided, else preserves incoming order.
 * - Under `title`, sorts A–Z with `__other__` kept at the bottom.
 */
export function sortPickerGroups<G extends SortablePickerGroup>(
  groups: readonly G[],
  options: {
    readonly sortBy: SortBy;
    readonly pinnedKeys?: ReadonlySet<string>;
    readonly orderRank?: ReadonlyMap<string, number>;
  },
): G[] {
  const { sortBy, pinnedKeys, orderRank } = options;
  const isPinned = (key: string) => key !== OTHER_PROJECT_KEY && Boolean(pinnedKeys?.has(key));
  const indexed = groups.map((group, index) => ({ group, index }));
  indexed.sort((a, b) => {
    const pinnedA = isPinned(a.group.key);
    const pinnedB = isPinned(b.group.key);
    if (pinnedA !== pinnedB) return pinnedA ? -1 : 1;
    if (sortBy === "recent" || sortBy === "urgency") {
      if (orderRank) {
        const rankA = orderRank.get(a.group.key) ?? Number.POSITIVE_INFINITY;
        const rankB = orderRank.get(b.group.key) ?? Number.POSITIVE_INFINITY;
        if (rankA !== rankB) return rankA - rankB;
      }
      return a.index - b.index;
    }
    if (a.group.key === OTHER_PROJECT_KEY && b.group.key !== OTHER_PROJECT_KEY) return 1;
    if (b.group.key === OTHER_PROJECT_KEY && a.group.key !== OTHER_PROJECT_KEY) return -1;
    return compareTitleLabels(a.group.title ?? a.group.key, b.group.title ?? b.group.key);
  });
  return indexed.map((entry) => entry.group);
}

/**
 * Orders project filter pills to match the picker's active sort and pinned projects:
 * pinned projects first, then by active rank (recency or urgency) or A–Z (under `title`).
 */
export function sortProjectOptions(
  options: readonly ProjectOption[],
  params: {
    readonly sortBy: SortBy;
    readonly pinnedKeys?: ReadonlySet<string>;
    readonly recencyRank?: ReadonlyMap<string, number>;
  },
): ProjectOption[] {
  const { sortBy, pinnedKeys, recencyRank } = params;
  return [...options].sort((a, b) => {
    const pinnedA = Boolean(pinnedKeys?.has(a.key));
    const pinnedB = Boolean(pinnedKeys?.has(b.key));
    if (pinnedA !== pinnedB) return pinnedA ? -1 : 1;
    if ((sortBy === "recent" || sortBy === "urgency") && recencyRank) {
      const rankA = recencyRank.get(a.key) ?? Number.POSITIVE_INFINITY;
      const rankB = recencyRank.get(b.key) ?? Number.POSITIVE_INFINITY;
      if (rankA !== rankB) return rankA - rankB;
    }
    return compareTitleLabels(a.label, b.label);
  });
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

export interface ProviderChoice {
  readonly providerId: string;
  readonly modelId: string;
}

/**
 * Preselects who gives a second opinion: the last model asked if it is not the source itself, else
 * another provider, else another model of the same provider.
 */
export function pickSecondOpinionChoice(
  providers: readonly ResolvedProvider[],
  source: { readonly provider: string | null; readonly model: string | null },
  remembered: ProviderChoice | null,
): ProviderChoice | null {
  const modelsOf = (provider: ResolvedProvider) => [
    ...provider.primaryModels,
    ...provider.extraModels,
  ];
  if (
    remembered &&
    !(remembered.providerId === source.provider && remembered.modelId === source.model)
  ) {
    const provider = providers.find((entry) => entry.id === remembered.providerId);
    if (provider && modelsOf(provider).some((model) => model.id === remembered.modelId)) {
      return remembered;
    }
  }
  const provider = providers.find((entry) => entry.id !== source.provider) ?? providers[0];
  if (!provider) return null;
  if (provider.id !== source.provider || provider.defaultModelId !== source.model) {
    return { providerId: provider.id, modelId: provider.defaultModelId };
  }
  const otherModel = modelsOf(provider).find((model) => model.id !== source.model);
  return { providerId: provider.id, modelId: otherModel?.id ?? provider.defaultModelId };
}

export interface RecentPair {
  readonly left: AgentTarget;
  readonly right: AgentTarget;
}

export const MAX_RECENT_PAIRS = 3;
export const MAX_PINNED_PAIRS = 3;

export function isPairPinned(
  pinned: readonly RecentPair[],
  left: AgentTarget | null,
  right: AgentTarget | null,
  fallbackHostId?: string,
): boolean {
  const normLeft = normalizeTarget(left);
  const normRight = normalizeTarget(right);
  if (!normLeft || !normRight) return false;
  const candidate: RecentPair = { left: normLeft, right: normRight };
  return pinned.some((entry) => samePairMembers(entry, candidate, fallbackHostId));
}

/**
 * Toggles a complete pair in the pinned list (order-independent). Adding a new pin prepends it
 * and caps at MAX_PINNED_PAIRS so pinning never silently fails.
 */
export function togglePinnedPair(
  pinned: readonly RecentPair[],
  left: AgentTarget | null,
  right: AgentTarget | null,
  fallbackHostId?: string,
): readonly RecentPair[] {
  const normLeft = normalizeTarget(left);
  const normRight = normalizeTarget(right);
  if (!normLeft || !normRight) return pinned;
  if (sameTarget(normLeft, normRight, fallbackHostId)) return pinned;
  const candidate: RecentPair = { left: normLeft, right: normRight };
  const exists = pinned.some((entry) => samePairMembers(entry, candidate, fallbackHostId));
  if (exists) {
    return pinned.filter((entry) => !samePairMembers(entry, candidate, fallbackHostId));
  }
  return [candidate, ...pinned].slice(0, MAX_PINNED_PAIRS);
}

export interface UndoSnapshot {
  readonly id: number;
  readonly left: AgentTarget | null;
  readonly right: AgentTarget | null;
  readonly composer: ComposerModes;
}

/**
 * Returns true when transitioning from `prev` to `next` drops or overwrites at least one
 * previously open conversation (i.e. not a pure swap or filling an empty side).
 */
export function shouldCaptureUndo(
  prev: Slots,
  next: Slots,
  fallbackHostId?: string,
): boolean {
  const kept = (target: AgentTarget | null) =>
    !target ||
    sameTarget(next.left, target, fallbackHostId) ||
    sameTarget(next.right, target, fallbackHostId);
  return !kept(prev.left) || !kept(prev.right);
}

/**
 * Swaps or toggles a quick instruction prefix at the start of a forwarded reply without
 * duplicating prefixes or clobbering manual edits to the body.
 */
export function applyForwardPrefix(
  text: string,
  previousPrefix: string | null,
  nextPrefix: string | null,
): string {
  let body = text;
  if (previousPrefix && body.startsWith(previousPrefix)) {
    body = body.slice(previousPrefix.length);
  }
  if (!nextPrefix) return body;
  if (body.startsWith(nextPrefix)) return body;
  return `${nextPrefix}${body}`;
}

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

export interface PersistedPairRecord {
  readonly left: string;
  readonly leftHost: string | null;
  readonly right: string;
  readonly rightHost: string | null;
}

export interface PersistedLayoutRecord {
  readonly left: string | null;
  readonly leftHost: string | null;
  readonly right: string | null;
  readonly rightHost: string | null;
  readonly ratio: number;
  readonly verticalRatio: number;
  readonly orientation: SplitOrientation;
  readonly leftComposer: ComposerMode;
  readonly rightComposer: ComposerMode;
  readonly groupBy: GroupBy;
  readonly groupSortBy?: SortBy;
  readonly sortBy: SortBy;
  readonly showSubagents: boolean;
  readonly showPreview: boolean;
  readonly showTimestamps: boolean;
  readonly recentPairs: readonly PersistedPairRecord[];
  readonly pinnedPairs: readonly PersistedPairRecord[];
  readonly pinnedProjects?: readonly string[];
  readonly collapsedGroups?: readonly string[];
}

export interface SplitStoreChanges {
  readonly slots: boolean;
  readonly ratios: boolean;
  readonly orientation: boolean;
  readonly composer: boolean;
  readonly prefs: boolean;
  readonly recentPairs: boolean;
  readonly pinnedPairs: boolean;
  readonly pinnedProjects: boolean;
  readonly collapsedGroups: boolean;
  readonly undo: boolean;
  readonly loaded: boolean;
}

function parseSavedPairs(entries: readonly PersistedPairRecord[]): RecentPair[] {
  const result: RecentPair[] = [];
  for (const entry of entries) {
    const left = normalizeTarget({ agentId: entry.left, hostId: entry.leftHost });
    const right = normalizeTarget({ agentId: entry.right, hostId: entry.rightHost });
    if (left && right && !sameTarget(left, right)) {
      result.push({ left, right });
    }
  }
  return result;
}

function serializePairs(pairs: readonly RecentPair[]): PersistedPairRecord[] {
  return pairs.map((pair) => ({
    left: pair.left.agentId,
    leftHost: pair.left.hostId ?? null,
    right: pair.right.agentId,
    rightHost: pair.right.hostId ?? null,
  }));
}

export function savedRecordToLayout(saved: PersistedLayoutRecord): HydratableLayout {
  return {
    left: saved.left ? normalizeTarget({ agentId: saved.left, hostId: saved.leftHost }) : null,
    right: saved.right ? normalizeTarget({ agentId: saved.right, hostId: saved.rightHost }) : null,
    ratios: {
      horizontal: clampRatio(saved.ratio),
      vertical: clampRatio(saved.verticalRatio),
    },
    orientation: saved.orientation,
    composer: {
      left: saved.leftComposer,
      right: saved.rightComposer,
    },
    prefs: {
      groupBy: saved.groupBy,
      groupSortBy: saved.groupSortBy ?? DEFAULT_PICKER_PREFS.groupSortBy,
      sortBy: saved.sortBy,
      showSubagents: saved.showSubagents,
      showPreview: saved.showPreview,
      showTimestamps: saved.showTimestamps,
    },
    recentPairs: parseSavedPairs(saved.recentPairs),
    pinnedPairs: parseSavedPairs(saved.pinnedPairs),
    pinnedProjects: parseSavedKeys(saved.pinnedProjects, normalizeProjectKey, MAX_PINNED_PROJECTS),
    collapsedGroups: parseSavedKeys(
      saved.collapsedGroups,
      normalizeGroupCollapseKey,
      MAX_COLLAPSED_GROUPS,
    ),
  };
}

export function layoutToSavedRecord(state: HydratableLayout): PersistedLayoutRecord {
  return {
    left: state.left?.agentId ?? null,
    leftHost: state.left?.hostId ?? null,
    right: state.right?.agentId ?? null,
    rightHost: state.right?.hostId ?? null,
    ratio: state.ratios.horizontal,
    verticalRatio: state.ratios.vertical,
    orientation: state.orientation,
    leftComposer: state.composer.left,
    rightComposer: state.composer.right,
    groupBy: state.prefs.groupBy,
    groupSortBy: state.prefs.groupSortBy,
    sortBy: state.prefs.sortBy,
    showSubagents: state.prefs.showSubagents,
    showPreview: state.prefs.showPreview,
    showTimestamps: state.prefs.showTimestamps,
    recentPairs: serializePairs(state.recentPairs),
    pinnedPairs: serializePairs(state.pinnedPairs),
    pinnedProjects: [...(state.pinnedProjects ?? [])],
    collapsedGroups: [...(state.collapsedGroups ?? [])],
  };
}

export function layoutMatchesSavedRecord(
  saved: PersistedLayoutRecord,
  state: HydratableLayout,
): boolean {
  const parsed = savedRecordToLayout(saved);
  return (
    sameTarget(parsed.left, state.left) &&
    sameTarget(parsed.right, state.right) &&
    parsed.ratios.horizontal === state.ratios.horizontal &&
    parsed.ratios.vertical === state.ratios.vertical &&
    parsed.orientation === state.orientation &&
    sameComposerModes(parsed.composer, state.composer) &&
    samePickerPrefs(parsed.prefs, state.prefs) &&
    sameRecentPairs(parsed.recentPairs, state.recentPairs) &&
    sameRecentPairs(parsed.pinnedPairs, state.pinnedPairs) &&
    sameStringList(parsed.pinnedProjects ?? [], state.pinnedProjects ?? []) &&
    sameStringList(parsed.collapsedGroups ?? [], state.collapsedGroups ?? [])
  );
}

/**
 * Pure, React-free core state machine powering the split view store so hydration, conflict
 * reconciliation, undo, and pinned pairs can be integration-tested directly under Node.
 */
export function createSplitStoreCore(onChange?: (changes: SplitStoreChanges) => void) {
  const EMPTY_PAIRS: readonly RecentPair[] = [];
  const EMPTY_KEYS: readonly string[] = [];
  let slots: Slots = { left: null, right: null };
  let ratios: SplitRatios = DEFAULT_RATIOS;
  let orientation: SplitOrientation = DEFAULT_ORIENTATION;
  let composer: ComposerModes = DEFAULT_COMPOSER_MODES;
  let prefs: PickerPrefs = DEFAULT_PICKER_PREFS;
  let recentPairs: readonly RecentPair[] = EMPTY_PAIRS;
  let pinnedPairs: readonly RecentPair[] = EMPTY_PAIRS;
  let pinnedProjects: readonly string[] = EMPTY_KEYS;
  let collapsedGroups: readonly string[] = EMPTY_KEYS;
  let state: HydratableLayout = {
    left: null,
    right: null,
    ratios: DEFAULT_RATIOS,
    orientation: DEFAULT_ORIENTATION,
    composer: DEFAULT_COMPOSER_MODES,
    prefs: DEFAULT_PICKER_PREFS,
    recentPairs: EMPTY_PAIRS,
    pinnedPairs: EMPTY_PAIRS,
    pinnedProjects: EMPTY_KEYS,
    collapsedGroups: EMPTY_KEYS,
  };
  let undoSnapshot: UndoSnapshot | null = null;
  let undoSeq = 0;
  let hydrated = false;
  let dirty = {
    left: false,
    right: false,
    horizontalRatio: false,
    verticalRatio: false,
    orientation: false,
    leftComposer: false,
    rightComposer: false,
    prefs: false,
    recentPairs: false,
    pinnedPairs: false,
    pinnedProjects: false,
    collapsedGroups: false,
  };

  const emit = (changes: SplitStoreChanges) => {
    if (
      changes.slots ||
      changes.ratios ||
      changes.orientation ||
      changes.composer ||
      changes.prefs ||
      changes.recentPairs ||
      changes.pinnedPairs ||
      changes.pinnedProjects ||
      changes.collapsedGroups ||
      changes.undo ||
      changes.loaded
    ) {
      onChange?.(changes);
    }
  };

  const applyState = (
    next: HydratableLayout,
    extra: { undo?: UndoSnapshot | null; loaded?: boolean } = {},
  ) => {
    const leftDiff = !sameTarget(next.left, slots.left);
    const rightDiff = !sameTarget(next.right, slots.right);
    const slotsChanged = leftDiff || rightDiff;
    const ratiosChanged = !sameRatios(next.ratios, ratios);
    const orientationChanged = next.orientation !== orientation;
    const composerChanged = !sameComposerModes(next.composer, composer);
    const prefsChanged = !samePickerPrefs(next.prefs, prefs);
    const recentChanged = !sameRecentPairs(next.recentPairs, recentPairs);
    const pinnedChanged = !sameRecentPairs(next.pinnedPairs, pinnedPairs);
    const nextPinnedProjects = next.pinnedProjects ?? EMPTY_KEYS;
    const nextCollapsedGroups = next.collapsedGroups ?? EMPTY_KEYS;
    const pinnedProjectsChanged = !sameStringList(nextPinnedProjects, pinnedProjects);
    const collapsedGroupsChanged = !sameStringList(nextCollapsedGroups, collapsedGroups);
    const undoChanged = "undo" in extra && extra.undo !== undoSnapshot;
    const loadedChanged = Boolean(extra.loaded);

    if (slotsChanged) {
      slots = {
        left: leftDiff ? next.left : slots.left,
        right: rightDiff ? next.right : slots.right,
      };
    }
    if (ratiosChanged) ratios = next.ratios;
    if (orientationChanged) orientation = next.orientation;
    if (composerChanged) composer = next.composer;
    if (prefsChanged) prefs = next.prefs;
    if (recentChanged) recentPairs = next.recentPairs;
    if (pinnedChanged) pinnedPairs = next.pinnedPairs;
    if (pinnedProjectsChanged) pinnedProjects = nextPinnedProjects;
    if (collapsedGroupsChanged) collapsedGroups = nextCollapsedGroups;
    if (undoChanged) undoSnapshot = extra.undo ?? null;

    if (
      slotsChanged ||
      ratiosChanged ||
      orientationChanged ||
      composerChanged ||
      prefsChanged ||
      recentChanged ||
      pinnedChanged ||
      pinnedProjectsChanged ||
      collapsedGroupsChanged
    ) {
      state = {
        left: slots.left,
        right: slots.right,
        ratios,
        orientation,
        composer,
        prefs,
        recentPairs,
        pinnedPairs,
        pinnedProjects,
        collapsedGroups,
      };
    }

    emit({
      slots: slotsChanged,
      ratios: ratiosChanged,
      orientation: orientationChanged,
      composer: composerChanged,
      prefs: prefsChanged,
      recentPairs: recentChanged,
      pinnedPairs: pinnedChanged,
      pinnedProjects: pinnedProjectsChanged,
      collapsedGroups: collapsedGroupsChanged,
      undo: undoChanged,
      loaded: loadedChanged,
    });
  };

  const captureUndoIfNeeded = (
    prevSlots: Slots,
    prevComposer: ComposerModes,
    nextSlots: Slots,
    fallbackHostId?: string,
  ): UndoSnapshot | null | undefined => {
    if (!shouldCaptureUndo(prevSlots, nextSlots, fallbackHostId)) return undefined;
    return {
      id: ++undoSeq,
      left: prevSlots.left,
      right: prevSlots.right,
      composer: { ...prevComposer },
    };
  };

  return {
    getState: () => state,
    getSlots: () => slots,
    getRatios: () => ratios,
    getOrientation: () => orientation,
    getComposerModes: () => composer,
    getPickerPrefs: () => prefs,
    getRecentPairs: () => recentPairs,
    getPinnedPairs: () => pinnedPairs,
    getPinnedProjects: () => pinnedProjects,
    getCollapsedGroups: () => collapsedGroups,
    getUndoSnapshot: () => undoSnapshot,
    isHydrated: () => hydrated,
    getDirtyFlags: (): HydrationDirtyFlags => ({ ...dirty }),

    clearDirtyFlags() {
      dirty = {
        left: false,
        right: false,
        horizontalRatio: false,
        verticalRatio: false,
        orientation: false,
        leftComposer: false,
        rightComposer: false,
        prefs: false,
        recentPairs: false,
        pinnedPairs: false,
        pinnedProjects: false,
        collapsedGroups: false,
      };
    },

    setSlots(nextSlots: Slots, fallbackHostId?: string, nextComposer?: ComposerModes, recordUndo = true) {
      const left = normalizeTarget(nextSlots.left);
      const right = normalizeTarget(nextSlots.right);
      const prevSlots = slots;
      const prevComposer = composer;
      if (!sameTarget(left, slots.left, fallbackHostId)) dirty.left = true;
      if (!sameTarget(right, slots.right, fallbackHostId)) dirty.right = true;
      if (nextComposer) {
        if (nextComposer.left !== composer.left) dirty.leftComposer = true;
        if (nextComposer.right !== composer.right) dirty.rightComposer = true;
      }
      const nextRecent = recordRecentPair(recentPairs, left, right, fallbackHostId);
      if (nextRecent !== recentPairs) dirty.recentPairs = true;
      const captured = recordUndo
        ? captureUndoIfNeeded(prevSlots, prevComposer, { left, right }, fallbackHostId)
        : undefined;
      applyState(
        {
          ...state,
          left,
          right,
          ...(nextComposer ? { composer: nextComposer } : {}),
          recentPairs: nextRecent,
        },
        captured !== undefined ? { undo: captured } : {},
      );
    },

    /** `besideSite`: a site covers the other side, so what is stored there is not on screen. */
    assignSlot(
      side: Side,
      target: AgentTarget | null,
      fallbackHostId?: string,
      besideSite = false,
    ): Slots {
      const prevSlots = slots;
      const prevComposer = composer;
      // Normally a replaced conversation moves to the other side when it is free. Under a site it
      // would vanish there and come back when the site closes.
      const replaced =
        besideSite &&
        target !== null &&
        slots[other(side)] === null &&
        !sameTarget(slots[side], target, fallbackHostId);
      const result = assignAgent(
        replaced ? { left: null, right: null } : slots,
        replaced ? DEFAULT_COMPOSER_MODES : composer,
        target,
        side,
        fallbackHostId,
      );
      if (!sameTarget(result.left, slots.left, fallbackHostId)) dirty.left = true;
      if (!sameTarget(result.right, slots.right, fallbackHostId)) dirty.right = true;
      if (result.composer.left !== composer.left) dirty.leftComposer = true;
      if (result.composer.right !== composer.right) dirty.rightComposer = true;
      const nextRecent = besideSite
        ? recentPairs
        : recordRecentPair(recentPairs, result.left, result.right, fallbackHostId);
      if (nextRecent !== recentPairs) dirty.recentPairs = true;
      const captured = captureUndoIfNeeded(
        prevSlots,
        prevComposer,
        { left: result.left, right: result.right },
        fallbackHostId,
      );
      applyState(
        {
          ...state,
          left: result.left,
          right: result.right,
          composer: result.composer,
          recentPairs: nextRecent,
        },
        captured !== undefined ? { undo: captured } : {},
      );
      return { left: result.left, right: result.right };
    },

    /** Both conversations are on screen again: remembers the pair if it changed under a site. */
    recordShownPair(fallbackHostId?: string) {
      const { left, right } = slots;
      const last = recentPairs[0];
      if (!left || !right || (last && samePairMembers(last, { left, right }, fallbackHostId))) return;
      const nextRecent = recordRecentPair(recentPairs, left, right, fallbackHostId);
      if (nextRecent === recentPairs) return;
      dirty.recentPairs = true;
      applyState({ ...state, recentPairs: nextRecent });
    },

    commitCompare(session: CompareSession, picked: AgentTarget, fallbackHostId?: string): boolean {
      const prevSlots = slots;
      const prevComposer = composer;
      const committed = commitCompareSession(slots, composer, session, picked, fallbackHostId);
      if (!committed) return false;
      dirty.left = true;
      dirty.right = true;
      dirty.leftComposer = true;
      dirty.rightComposer = true;
      const nextRecent = recordRecentPair(
        recentPairs,
        committed.left,
        committed.right,
        fallbackHostId,
      );
      if (nextRecent !== recentPairs) dirty.recentPairs = true;
      const captured = captureUndoIfNeeded(
        prevSlots,
        prevComposer,
        { left: committed.left, right: committed.right },
        fallbackHostId,
      );
      applyState(
        {
          ...state,
          left: committed.left,
          right: committed.right,
          composer: committed.composer,
          recentPairs: nextRecent,
        },
        captured !== undefined ? { undo: captured } : {},
      );
      return true;
    },

    openPair(pair: RecentPair, fallbackHostId?: string) {
      this.setSlots({ left: pair.left, right: pair.right }, fallbackHostId);
    },

    swapSlotsAndModes() {
      dirty.left = true;
      dirty.right = true;
      dirty.leftComposer = true;
      dirty.rightComposer = true;
      applyState(
        {
          ...state,
          left: slots.right,
          right: slots.left,
          composer: { left: composer.right, right: composer.left },
        },
        { undo: null },
      );
    },

    undoLastChange(fallbackHostId?: string, besideSite = false): boolean {
      const snap = undoSnapshot;
      if (!snap) return false;
      dirty.left = true;
      dirty.right = true;
      dirty.leftComposer = true;
      dirty.rightComposer = true;
      const nextRecent = besideSite
        ? recentPairs
        : recordRecentPair(recentPairs, snap.left, snap.right, fallbackHostId);
      if (nextRecent !== recentPairs) dirty.recentPairs = true;
      applyState(
        {
          ...state,
          left: snap.left,
          right: snap.right,
          composer: snap.composer,
          recentPairs: nextRecent,
        },
        { undo: null },
      );
      return true;
    },

    dismissUndo() {
      if (!undoSnapshot) return;
      applyState(state, { undo: null });
    },

    togglePinPair(left: AgentTarget | null, right: AgentTarget | null, fallbackHostId?: string): boolean {
      const nextPinned = togglePinnedPair(pinnedPairs, left, right, fallbackHostId);
      if (nextPinned === pinnedPairs) return false;
      dirty.pinnedPairs = true;
      const nowPinned = isPairPinned(nextPinned, left, right, fallbackHostId);
      applyState({ ...state, pinnedPairs: nextPinned });
      return nowPinned;
    },

    togglePinProject(projectKey: string): boolean {
      const nextPinned = togglePinnedProject(pinnedProjects, projectKey);
      if (nextPinned === pinnedProjects) return false;
      dirty.pinnedProjects = true;
      const key = normalizeProjectKey(projectKey);
      applyState({ ...state, pinnedProjects: nextPinned });
      return Boolean(key && nextPinned.includes(key));
    },

    toggleCollapseGroup(groupKey: string): boolean {
      const nextCollapsed = toggleCollapsedGroup(collapsedGroups, groupKey);
      if (nextCollapsed === collapsedGroups) return false;
      dirty.collapsedGroups = true;
      const key = normalizeGroupCollapseKey(groupKey);
      applyState({ ...state, collapsedGroups: nextCollapsed });
      return Boolean(key && nextCollapsed.includes(key));
    },

    setGroupsCollapsed(groupKeys: readonly string[], collapse: boolean) {
      const nextCollapsed = setCollapsedGroupsForKeys(collapsedGroups, groupKeys, collapse);
      if (nextCollapsed === collapsedGroups) return;
      dirty.collapsedGroups = true;
      applyState({ ...state, collapsedGroups: nextCollapsed });
    },

    setRatio(ratio: number, axis: SplitOrientation = orientation) {
      if (axis === "horizontal") dirty.horizontalRatio = true;
      else dirty.verticalRatio = true;
      applyState({ ...state, ratios: { ...ratios, [axis]: clampRatio(ratio) } });
    },

    setOrientation(next: SplitOrientation) {
      dirty.orientation = true;
      applyState({ ...state, orientation: next });
    },

    setComposerMode(side: Side, mode: ComposerMode) {
      if (side === "left") dirty.leftComposer = true;
      else dirty.rightComposer = true;
      applyState({ ...state, composer: { ...composer, [side]: mode } });
    },

    setPickerPrefs(changes: Partial<PickerPrefs>) {
      dirty.prefs = true;
      applyState({ ...state, prefs: { ...prefs, ...changes } });
    },

    hydrate(saved: PersistedLayoutRecord) {
      if (hydrated) return;
      hydrated = true;
      const merged = mergeHydratedLayout(state, savedRecordToLayout(saved), dirty);
      applyState(merged, { loaded: true });
    },

    reconcileReloaded(saved: PersistedLayoutRecord) {
      const merged = mergeHydratedLayout(state, savedRecordToLayout(saved), dirty);
      applyState(merged);
    },

    giveUpHydration() {
      if (hydrated) return;
      hydrated = true;
      emit({
        slots: false,
        ratios: false,
        orientation: false,
        composer: false,
        prefs: false,
        recentPairs: false,
        pinnedPairs: false,
        pinnedProjects: false,
        collapsedGroups: false,
        undo: false,
        loaded: true,
      });
    },

    matchesSaved: (saved: PersistedLayoutRecord) => layoutMatchesSavedRecord(saved, state),
    toSettingsPayload: () => layoutToSavedRecord(state),

    reset() {
      slots = { left: null, right: null };
      ratios = DEFAULT_RATIOS;
      orientation = DEFAULT_ORIENTATION;
      composer = DEFAULT_COMPOSER_MODES;
      prefs = DEFAULT_PICKER_PREFS;
      recentPairs = EMPTY_PAIRS;
      pinnedPairs = EMPTY_PAIRS;
      pinnedProjects = EMPTY_KEYS;
      collapsedGroups = EMPTY_KEYS;
      state = {
        left: null,
        right: null,
        ratios: DEFAULT_RATIOS,
        orientation: DEFAULT_ORIENTATION,
        composer: DEFAULT_COMPOSER_MODES,
        prefs: DEFAULT_PICKER_PREFS,
        recentPairs: EMPTY_PAIRS,
        pinnedPairs: EMPTY_PAIRS,
        pinnedProjects: EMPTY_KEYS,
        collapsedGroups: EMPTY_KEYS,
      };
      undoSnapshot = null;
      undoSeq = 0;
      hydrated = false;
      this.clearDirtyFlags();
    },
  };
}

export type StatusFilter = "all" | "active" | "attention";

export interface PickerFilterState {
  readonly hostId: string | null;
  readonly project: string | null;
  /** Several widen the results. An empty list means every provider. */
  readonly providers: readonly string[];
  /** Workspace label names. Several widen the results. An empty list means no label filter. */
  readonly labels: readonly string[];
  readonly status: StatusFilter;
  readonly period: PeriodFilter;
  readonly pinnedOnly: boolean;
}

export const DEFAULT_PICKER_FILTERS: PickerFilterState = {
  hostId: null,
  project: null,
  providers: [],
  labels: [],
  status: "all",
  period: "all",
  pinnedOnly: false,
};

export function samePickerFilters(a: PickerFilterState, b: PickerFilterState): boolean {
  return (
    a.hostId === b.hostId &&
    a.project === b.project &&
    sameStringList(a.providers, b.providers) &&
    sameStringList(a.labels, b.labels) &&
    a.status === b.status &&
    a.period === b.period &&
    a.pinnedOnly === b.pinnedOnly
  );
}

/** Adds or removes a value, keeping the list sorted so the same choices always compare equal. */
export function toggleListValue(list: readonly string[], value: string): readonly string[] {
  return list.includes(value) ? list.filter((other) => other !== value) : [...list, value].sort();
}

/**
 * Counts active modal filters, one per chip (excludes host tab selection, which lives directly in
 * the picker).
 */
export function countModalFilters(filters: PickerFilterState): number {
  let count = filters.providers.length + filters.labels.length;
  if (filters.project) count++;
  if (filters.status !== "all") count++;
  if (filters.period !== "all") count++;
  if (filters.pinnedOnly) count++;
  return count;
}

/** Clears all modal filters while preserving the active device tab. */
export function clearModalFilters(filters: PickerFilterState): PickerFilterState {
  return {
    ...DEFAULT_PICKER_FILTERS,
    hostId: filters.hostId,
  };
}

/** A workspace matches when it carries at least one of the chosen labels. */
export function matchesLabelFilter(
  workspaceLabels: readonly string[],
  chosen: readonly string[],
): boolean {
  return chosen.length === 0 || workspaceLabels.some((label) => chosen.includes(label));
}

/** Labels to offer: those in scope, plus chosen ones that left it, so they can still be removed. */
export function labelFilterOptions(
  inScope: readonly string[],
  chosen: readonly string[],
): readonly string[] {
  return [...new Set([...inScope, ...chosen])].sort(compareTitleLabels);
}

/** Where a conversation created in a project runs. */
export type ProjectIsolation = "directory" | "worktree";

/** Only a git project can be given a worktree. */
export function canChooseIsolation(projectKind: string | null | undefined): boolean {
  return projectKind === "git";
}

/**
 * What to pass to `createWorkspace`. Undefined keeps Paseo's default: a workspace directly in the
 * project's folder. For a worktree, Paseo picks the default branch and the name of the new one.
 */
export function projectWorkspaceInput(
  project: { readonly id: string; readonly rootPath: string; readonly kind: string },
  isolation: ProjectIsolation,
) {
  if (isolation !== "worktree" || !canChooseIsolation(project.kind)) return undefined;
  return {
    source: {
      kind: "worktree" as const,
      cwd: project.rootPath,
      projectId: project.id,
      action: "branch-off" as const,
    },
  };
}

export const MAX_INLINE_PAIRS = 3;
export const MAX_COLLAPSED_PROJECT_PILLS = 6;

export interface InlinePairsSelection {
  readonly pinned: readonly RecentPair[];
  readonly recent: readonly RecentPair[];
  readonly totalCount: number;
  readonly overflowCount: number;
}

/**
 * Caps inline pairs shown inside the empty picker so pinned/recent shortcuts never bury the
 * conversation list, prioritizing pinned pairs first and reporting how many more exist.
 */
export function selectInlinePairs(
  pinnedPairs: readonly RecentPair[],
  recentPairs: readonly RecentPair[],
  fallbackHostId?: string,
  maxVisible = MAX_INLINE_PAIRS,
): InlinePairsSelection {
  const unpinnedRecent = recentPairs.filter(
    (pair) => !isPairPinned(pinnedPairs, pair.left, pair.right, fallbackHostId),
  );
  const totalCount = pinnedPairs.length + unpinnedRecent.length;
  const cap = Math.max(0, maxVisible);
  const pinned = pinnedPairs.slice(0, cap);
  const remaining = Math.max(0, cap - pinned.length);
  const recent = unpinnedRecent.slice(0, remaining);
  const shown = pinned.length + recent.length;
  return {
    pinned,
    recent,
    totalCount,
    overflowCount: Math.max(0, totalCount - shown),
  };
}

/**
 * Limits project filter pills when collapsed while guaranteeing any currently selected project
 * remains visible.
 */
export function selectVisibleProjectPills(
  projects: readonly ProjectOption[],
  activeProjectKey: string | null,
  expanded: boolean,
  limit = MAX_COLLAPSED_PROJECT_PILLS,
): { readonly visible: readonly ProjectOption[]; readonly hiddenCount: number } {
  if (expanded || projects.length <= limit) {
    return { visible: projects, hiddenCount: 0 };
  }
  const visible = projects.slice(0, limit);
  if (activeProjectKey && !visible.some((p) => p.key === activeProjectKey)) {
    const selected = projects.find((p) => p.key === activeProjectKey);
    if (selected) {
      return {
        visible: [...visible.slice(0, Math.max(0, limit - 1)), selected],
        hiddenCount: Math.max(0, projects.length - limit),
      };
    }
  }
  return {
    visible,
    hiddenCount: Math.max(0, projects.length - visible.length),
  };
}

/**
 * Orders slot header subtitle parts so urgent/live statuses lead instead of being truncated on
 * narrow split panes.
 */
export function formatSlotSubtitle(input: {
  readonly place?: string | null;
  readonly host?: string | null;
  readonly status?: string | null;
  readonly statusFirst?: boolean;
  readonly agentTitle?: string | null;
}): string {
  const parts = input.statusFirst
    ? [input.status, input.place, input.host, input.agentTitle]
    : [input.place, input.host, input.status, input.agentTitle];
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(" · ");
}
