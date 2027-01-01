import type { WorkspaceRef } from "@getpaseo/plugin/client";
import { useSettings } from "@getpaseo/plugin/client";
import { memo, useEffect, useRef, useSyncExternalStore } from "react";
import { Dimensions } from "react-native";
import {
  compareSessionForSend,
  createSplitStoreCore,
  DEFAULT_PICKER_FILTERS,
  DEFAULT_PICKER_PREFS,
  DEFAULT_SPLIT_UI,
  nextComposerMode,
  pendingNativeAfterAssign,
  pendingNativeAfterSwap,
  other,
  samePickerFilters,
  sameSplitUi,
  sameTarget,
  slotsForSite,
  splitUiAfterSwap,
  splitUiForCompare,
  splitUiForFocus,
  type AgentTarget,
  type CompareSession,
  type ComposerMode,
  type ComposerModes,
  type HydratableLayout,
  type PendingNativeSession,
  type PickerFilterState,
  type PickerPrefs,
  type RecentPair,
  type Side,
  type SiteLayer,
  type Slots,
  type SplitOrientation,
  type SplitRatios,
  type SplitStoreChanges,
  type SplitUiState,
  type StatusFilter,
  type UndoSnapshot,
} from "../shared/logic";
import { layoutSettings, type LayoutSettings } from "../shared/settings";

export {
  agentUrgencyPriority,
  applyForwardPrefix,
  assignAgent,
  buildProjectLabels,
  clampRatio,
  clampRatioForSize,
  commitCompareSession,
  compareAgentUrgency,
  composerPropFor,
  computeConversationLabels,
  createSplitStoreCore,
  DEFAULT_PICKER_FILTERS,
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
  isSiteCovered,
  matchesPeriodFilter,
  MAX_COLLAPSED_GROUPS,
  MAX_COLLAPSED_PROJECT_PILLS,
  MAX_INLINE_PAIRS,
  MAX_PINNED_PAIRS,
  MAX_PINNED_PROJECTS,
  MAX_RECENT_PAIRS,
  mergeHydratedLayout,
  minPaneWidthForSize,
  nextComposerMode,
  normalizeGroupCollapseKey,
  normalizeProjectKey,
  normalizeTarget,
  other,
  OTHER_PROJECT_KEY,
  pendingNativeAfterAssign,
  pendingNativeAfterSwap,
  PERIOD_FILTER_VALUES,
  periodCutoffMs,
  pickSecondOpinionChoice,
  PLACEMENTS,
  placementOrientation,
  placementSide,
  recordRecentPair,
  resolveSelectableProviders,
  sameCompareSession,
  sameComposerModes,
  samePairMembers,
  samePickerFilters,
  samePickerPrefs,
  sameRatios,
  sameRecentPair,
  sameRecentPairs,
  sameSplitUi,
  sameStringList,
  sameTarget,
  selectInlinePairs,
  selectVisibleProjectPills,
  setCollapsedGroupsForKeys,
  shouldCaptureUndo,
  sideFacing,
  SIDES,
  sidePlacement,
  sortPickerGroups,
  sortProjectOptions,
  splitUiAfterSwap,
  splitUiForCompare,
  splitUiForFocus,
  startCompareSession,
  targetHostId,
  targetKey,
  toggleCollapsedGroup,
  togglePinnedPair,
  togglePinnedProject,
  visibleSlotsFor,
  withAgent,
  type AgentTarget,
  type AgentUrgencyFields,
  type CompareSession,
  type ComposerMode,
  type ComposerModes,
  type ConversationLabelInput,
  type ConversationLabels,
  type InlinePairsSelection,
  type PendingNativeSession,
  type PeriodFilter,
  type PickerFilterState,
  type Placement,
  type ProjectGroupEntry,
  type ProjectOption,
  type ProviderChoice,
  type ProviderModelChoice,
  type RawProviderEntry,
  type RecentPair,
  type ResolvedModel,
  type ResolvedProvider,
  type Side,
  type SiteLayer,
  type Slots,
  type SplitOrientation,
  type SplitRatios,
  type SplitUiState,
  type StatusFilter,
  type TimelineEntryLike,
  type UndoSnapshot,
} from "../shared/logic";

export type SplitState = HydratableLayout;

const COMPACT_WIDTH_FALLBACK = 768;

let uiState: SplitUiState = DEFAULT_SPLIT_UI;
let pickerFilters: PickerFilterState = DEFAULT_PICKER_FILTERS;
let pendingNative: PendingNativeSession | null = null;
let pendingSecondOpinion: AgentTarget | null = null;
let lastKnownCompact: boolean | null = null;
let currentHostId: string | null = null;
let activeSidebarReporters = 0;
let mountedScreens = 0;
let site: SiteLayer | null = null;
let dividerDragging = false;
/** What each mounted sidebar row says of its own host: whether Split view is the screen shown. */
const sidebarReports = new Map<symbol, { readonly hostId: string; readonly active: boolean }>();

const stateListeners = new Set<() => void>();
const slotListeners = new Set<() => void>();
const ratioListeners = new Set<() => void>();
const orientationListeners = new Set<() => void>();
const composerListeners = new Set<() => void>();
const prefsListeners = new Set<() => void>();
const pickerFiltersListeners = new Set<() => void>();
const compactViewportListeners = new Set<() => void>();
const recentPairsListeners = new Set<() => void>();
const pinnedPairsListeners = new Set<() => void>();
const pinnedProjectsListeners = new Set<() => void>();
const collapsedGroupsListeners = new Set<() => void>();
const undoListeners = new Set<() => void>();
const uiListeners = new Set<() => void>();
const nativeListeners = new Set<() => void>();
const secondOpinionListeners = new Set<() => void>();
const loadedListeners = new Set<() => void>();
const siteListeners = new Set<() => void>();
const draggingListeners = new Set<() => void>();
const sidebarReportListeners = new Set<() => void>();

function notify(set: Set<() => void>) {
  for (const listener of set) listener();
}

function dispatchChanges(changes: SplitStoreChanges) {
  if (changes.slots) notify(slotListeners);
  if (changes.ratios) notify(ratioListeners);
  if (changes.orientation) notify(orientationListeners);
  if (changes.composer) notify(composerListeners);
  if (changes.prefs) notify(prefsListeners);
  if (changes.recentPairs) notify(recentPairsListeners);
  if (changes.pinnedPairs) notify(pinnedPairsListeners);
  if (changes.pinnedProjects) notify(pinnedProjectsListeners);
  if (changes.collapsedGroups) notify(collapsedGroupsListeners);
  if (changes.undo) notify(undoListeners);
  if (changes.loaded) notify(loadedListeners);
  if (
    changes.slots ||
    changes.ratios ||
    changes.orientation ||
    changes.composer ||
    changes.prefs ||
    changes.recentPairs ||
    changes.pinnedPairs ||
    changes.pinnedProjects ||
    changes.collapsedGroups
  ) {
    notify(stateListeners);
  }
}

const core = createSplitStoreCore(dispatchChanges);

export function setCompactViewport(compact: boolean) {
  if (lastKnownCompact === compact) return;
  lastKnownCompact = compact;
  notify(compactViewportListeners);
}

export function subscribeCompactViewport(listener: () => void): () => void {
  compactViewportListeners.add(listener);
  return () => {
    compactViewportListeners.delete(listener);
  };
}

export function setCurrentHostId(hostId: string | null) {
  currentHostId = hostId;
}

export function registerSidebarSplitActive(): () => void {
  activeSidebarReporters += 1;
  return () => {
    activeSidebarReporters = Math.max(0, activeSidebarReporters - 1);
  };
}

export function registerSplitScreenMount(): () => void {
  mountedScreens += 1;
  return () => {
    mountedScreens = Math.max(0, mountedScreens - 1);
  };
}

/** Keeps what one sidebar row knows about its host, until the returned cleanup runs. */
export function reportSidebarScreen(hostId: string, active: boolean): () => void {
  const token = Symbol(hostId);
  sidebarReports.set(token, { hostId, active });
  notify(sidebarReportListeners);
  return () => {
    sidebarReports.delete(token);
    notify(sidebarReportListeners);
  };
}

/** Null when no row speaks for this host: it is hidden, or shows another host. */
function sidebarScreenFor(hostId: string): boolean | null {
  let known: boolean | null = null;
  for (const report of sidebarReports.values()) {
    if (report.hostId === hostId) known = known === true || report.active;
  }
  return known;
}

/** True when Split View is currently mounted and reported as the active screen by the sidebar. */
export function isSplitScreenActive(): boolean {
  return activeSidebarReporters > 0 && mountedScreens > 0;
}

/** True on phones or narrow mobile web viewports where desktop workspace splits are not useful. */
export function isCompactViewport(): boolean {
  if (lastKnownCompact !== null) return lastKnownCompact;
  try {
    const width = Dimensions.get("window").width;
    return width > 0 && width < COMPACT_WIDTH_FALLBACK;
  } catch {
    return false;
  }
}

export function getState(): SplitState {
  return core.getState();
}

export function getSlots(): Slots {
  return core.getSlots();
}

export function getRatios(): SplitRatios {
  return core.getRatios();
}

export function getOrientation(): SplitOrientation {
  return core.getOrientation();
}

export function getComposerModes(): ComposerModes {
  return core.getComposerModes();
}

export function getPickerPrefs(): PickerPrefs {
  return core.getPickerPrefs();
}

export function getRecentPairs(): readonly RecentPair[] {
  return core.getRecentPairs();
}

export function getPinnedPairs(): readonly RecentPair[] {
  return core.getPinnedPairs();
}

export function getPinnedProjects(): readonly string[] {
  return core.getPinnedProjects();
}

export function getCollapsedGroups(): readonly string[] {
  return core.getCollapsedGroups();
}

export function getUndoSnapshot(): UndoSnapshot | null {
  return core.getUndoSnapshot();
}

export function setSlots(slots: Slots, fallbackHostId?: string, composer?: ComposerModes) {
  setSite(null);
  core.setSlots(slots, fallbackHostId, composer);
}

export function assignSlot(
  side: Side,
  target: AgentTarget | null,
  fallbackHostId?: string,
): Slots {
  if (target && pendingNative) setPendingNative(pendingNativeAfterAssign(pendingNative, side));
  // A conversation put where the site is takes its place. One put beside it leaves it alone.
  if (site?.side === side) setSite(null);
  return core.assignSlot(side, target, fallbackHostId, site !== null);
}

export function placeAgent(target: AgentTarget, side: Side, fallbackHostId?: string): Slots {
  return assignSlot(side, target, fallbackHostId ?? currentHostId ?? undefined);
}

export function commitCompare(
  session: CompareSession,
  picked: AgentTarget,
  fallbackHostId?: string,
): boolean {
  setPendingNative(null);
  const committed = core.commitCompare(session, picked, fallbackHostId);
  if (committed) setSite(null);
  return committed;
}

export function openPair(pair: RecentPair, fallbackHostId?: string) {
  setPendingNative(null);
  setSite(null);
  core.openPair(pair, fallbackHostId);
}

export function swapSlotsAndModes() {
  if (pendingNative) setPendingNative(pendingNativeAfterSwap(pendingNative));
  if (site) setSite({ ...site, side: other(site.side) });
  core.swapSlotsAndModes();
}

export function undoLastChange(fallbackHostId?: string): boolean {
  const covered = site ? core.getSlots()[site.side] : null;
  if (!core.undoLastChange(fallbackHostId, site !== null)) return false;
  // The site must not hide the conversation that was just brought back.
  if (site && !sameTarget(core.getSlots()[site.side], covered, fallbackHostId)) {
    setSite(null);
    core.recordShownPair(fallbackHostId);
  }
  return true;
}

export function dismissUndo() {
  core.dismissUndo();
}

export function togglePinPair(
  left: AgentTarget | null,
  right: AgentTarget | null,
  fallbackHostId?: string,
): boolean {
  return core.togglePinPair(left, right, fallbackHostId);
}

export function togglePinProject(projectKey: string): boolean {
  return core.togglePinProject(projectKey);
}

export function toggleCollapseGroup(groupKey: string): boolean {
  return core.toggleCollapseGroup(groupKey);
}

export function setGroupsCollapsed(groupKeys: readonly string[], collapse: boolean) {
  core.setGroupsCollapsed(groupKeys, collapse);
}

function setSite(next: SiteLayer | null) {
  if (next === site) return;
  site = next;
  notify(siteListeners);
}

export function getSite(): SiteLayer | null {
  return site;
}

/** Shows the local servers of a workspace over one side. There is one site at a time. */
export function openSite(side: Side, workspace: WorkspaceRef, fallbackHostId?: string) {
  if (pendingNative) setPendingNative(pendingNativeAfterAssign(pendingNative, side));
  const kept = slotsForSite(core.getSlots(), uiState.compareSession, side, fallbackHostId);
  if (kept) core.setSlots(kept, fallbackHostId);
  setSite({ side, workspace });
  focusSide(side, false);
}

/** Gives the side back as it was under the site. */
export function closeSite(fallbackHostId?: string) {
  if (!site) return;
  const { side } = site;
  setSite(null);
  core.recordShownPair(fallbackHostId);
  focusSide(side, false);
}

/** While the divider moves, a shield keeps the frame of a site from taking the mouse. */
export function setDividerDragging(next: boolean) {
  if (next === dividerDragging) return;
  dividerDragging = next;
  notify(draggingListeners);
}

export function setRatio(ratio: number, orientation: SplitOrientation = core.getOrientation()) {
  core.setRatio(ratio, orientation);
}

export function setOrientation(orientation: SplitOrientation) {
  core.setOrientation(orientation);
}

export function toggleOrientation() {
  core.setOrientation(core.getOrientation() === "horizontal" ? "vertical" : "horizontal");
}

export function setComposerMode(side: Side, mode: ComposerMode) {
  core.setComposerMode(side, mode);
}

export function cycleComposerMode(side: Side) {
  core.setComposerMode(side, nextComposerMode(core.getComposerModes()[side]));
}

export function setPickerPrefs(changes: Partial<PickerPrefs>) {
  core.setPickerPrefs(changes);
}

export function resetPickerPrefs() {
  core.setPickerPrefs(DEFAULT_PICKER_PREFS);
}

export function getPickerFilters(): PickerFilterState {
  return pickerFilters;
}

export function setPickerFilters(
  next: PickerFilterState | ((prev: PickerFilterState) => PickerFilterState),
) {
  const resolved = typeof next === "function" ? next(pickerFilters) : next;
  if (samePickerFilters(pickerFilters, resolved)) return;
  pickerFilters = resolved;
  notify(pickerFiltersListeners);
}

function setUiState(next: SplitUiState) {
  if (sameSplitUi(uiState, next)) return;
  uiState = next;
  notify(uiListeners);
}

export function getSplitUi(): SplitUiState {
  return uiState;
}

/** Focuses a side (and optionally opens its picker) across all mounted SplitScreen instances. */
export function focusSide(side: Side, pick = false) {
  setUiState(splitUiForFocus(side, pick));
}

/** Shows a conversation on one side. It completes a "Compare with…" session waiting for its second one. */
export function sendAgent(target: AgentTarget, side: Side) {
  const waiting = uiState.compareSession;
  if (!waiting) {
    placeAgent(target, side);
    focusSide(side, false);
    return;
  }
  const hostId = currentHostId ?? undefined;
  const isAnchor = sameTarget(waiting.anchor, target, hostId);
  const session = compareSessionForSend(waiting, side, isAnchor);
  if (isAnchor) {
    setUiState({ picking: session.pickSide, compareSession: session, activeSide: session.pickSide, maximized: null });
    return;
  }
  commitCompare(session, target, hostId);
  focusSide(side, false);
}

/** Starts a non-destructive "Compare with…" session anchored on `anchor`. */
export function startCompare(anchor: AgentTarget, fallbackHostId?: string): CompareSession | null {
  const next = splitUiForCompare(core.getSlots(), anchor, fallbackHostId ?? currentHostId ?? undefined);
  if (!next) return null;
  setUiState(next);
  return next.compareSession;
}

export function setActiveSideState(side: Side) {
  if (uiState.activeSide === side) return;
  setUiState({ ...uiState, activeSide: side });
}

export function setMaximizedState(side: Side | null) {
  if (uiState.maximized === side) return;
  setUiState({ ...uiState, maximized: side });
}

export function toggleMaximizedState(side: Side) {
  setMaximizedState(uiState.maximized === side ? null : side);
}

export function openPickerForSide(side: Side) {
  setUiState({ ...uiState, compareSession: null, picking: side, activeSide: side });
}

export function togglePickerForSide(side: Side) {
  setUiState({
    ...uiState,
    compareSession: null,
    activeSide: side,
    picking: uiState.picking === side ? null : side,
  });
}

export function cancelPickerState() {
  if (uiState.compareSession === null && uiState.picking === null) return;
  setUiState({ ...uiState, compareSession: null, picking: null });
}

export function clearSplitUiOverlays() {
  setUiState({ ...uiState, compareSession: null, picking: null, maximized: null });
}

export function swapSplitUi() {
  setUiState(splitUiAfterSwap(uiState));
}

function setPendingNative(next: PendingNativeSession | null) {
  if (next === pendingNative) return;
  pendingNative = next;
  notify(nativeListeners);
}

/**
 * Remembers which side to fill before the user leaves for Paseo's native creation screen. Kept in
 * memory only: the split view may unmount meanwhile, but a restart makes the wait pointless.
 */
export function beginNativeSession(
  side: Side,
  compare: CompareSession | null,
  knownAgentKeys: ReadonlySet<string>,
) {
  setPendingNative({
    side,
    compare: compare?.pickSide === side ? compare : null,
    startedAt: Date.now(),
    knownAgentKeys,
  });
}

export function dismissNativeSession() {
  setPendingNative(null);
}

export function getPendingNativeSession(): PendingNativeSession | null {
  return pendingNative;
}

/** Queues a Second opinion / Fork request triggered outside SplitScreen (e.g. Sidebar+ bridge). */
export function requestSecondOpinion(target: AgentTarget) {
  pendingSecondOpinion = target;
  notify(secondOpinionListeners);
}

export function consumePendingSecondOpinion(): AgentTarget | null {
  const next = pendingSecondOpinion;
  if (next === null) return null;
  pendingSecondOpinion = null;
  notify(secondOpinionListeners);
  return next;
}

export function getPendingSecondOpinion(): AgentTarget | null {
  return pendingSecondOpinion;
}

function subscribeTo(set: Set<() => void>) {
  return (listener: () => void) => {
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  };
}

const subscribeState = subscribeTo(stateListeners);
const subscribeSlots = subscribeTo(slotListeners);
const subscribeRatio = subscribeTo(ratioListeners);
const subscribeOrientation = subscribeTo(orientationListeners);
const subscribeComposer = subscribeTo(composerListeners);
const subscribePrefs = subscribeTo(prefsListeners);
const subscribePickerFilters = subscribeTo(pickerFiltersListeners);
const subscribeRecentPairs = subscribeTo(recentPairsListeners);
const subscribePinnedPairs = subscribeTo(pinnedPairsListeners);
const subscribePinnedProjects = subscribeTo(pinnedProjectsListeners);
const subscribeCollapsedGroups = subscribeTo(collapsedGroupsListeners);
const subscribeUndo = subscribeTo(undoListeners);
const subscribeUi = subscribeTo(uiListeners);
const subscribeNative = subscribeTo(nativeListeners);
const subscribeSecondOpinion = subscribeTo(secondOpinionListeners);
const subscribeLoaded = subscribeTo(loadedListeners);
const subscribeSite = subscribeTo(siteListeners);
const subscribeDragging = subscribeTo(draggingListeners);
const subscribeSidebarReports = subscribeTo(sidebarReportListeners);
const isDividerDragging = () => dividerDragging;

/** Subscribes only to left/right slots so dragging the divider never re-renders the sidebar. */
export function useSplitSlots(): Slots {
  return useSyncExternalStore(subscribeSlots, getSlots, getSlots);
}

/** Subscribes only to the horizontal and vertical split ratios. */
export function useSplitRatios(): SplitRatios {
  return useSyncExternalStore(subscribeRatio, getRatios, getRatios);
}

/** Subscribes only to the split orientation (side-by-side vs stacked). */
export function useSplitOrientation(): SplitOrientation {
  return useSyncExternalStore(subscribeOrientation, getOrientation, getOrientation);
}

/** Subscribes only to per-side composer modes. */
export function useComposerModes(): ComposerModes {
  return useSyncExternalStore(subscribeComposer, getComposerModes, getComposerModes);
}

/** Subscribes only to picker display preferences. */
export function usePickerPrefs(): PickerPrefs {
  return useSyncExternalStore(subscribePrefs, getPickerPrefs, getPickerPrefs);
}

/** Subscribes to session-level picker filters shared across left/right picker transitions. */
export function usePickerFilters(): PickerFilterState {
  return useSyncExternalStore(subscribePickerFilters, getPickerFilters, getPickerFilters);
}

/** Subscribes only to the list of recently opened conversation pairs. */
export function useRecentPairs(): readonly RecentPair[] {
  return useSyncExternalStore(subscribeRecentPairs, getRecentPairs, getRecentPairs);
}

/** Subscribes only to the list of pinned conversation pairs. */
export function usePinnedPairs(): readonly RecentPair[] {
  return useSyncExternalStore(subscribePinnedPairs, getPinnedPairs, getPinnedPairs);
}

/** Subscribes only to the list of pinned project keys in the picker. */
export function usePinnedProjects(): readonly string[] {
  return useSyncExternalStore(subscribePinnedProjects, getPinnedProjects, getPinnedProjects);
}

/** Subscribes only to the list of collapsed group keys in the picker. */
export function useCollapsedGroups(): readonly string[] {
  return useSyncExternalStore(subscribeCollapsedGroups, getCollapsedGroups, getCollapsedGroups);
}

/** Subscribes only to the transient undo snapshot captured after removing or replacing a slot. */
export function useUndoSnapshot(): UndoSnapshot | null {
  return useSyncExternalStore(subscribeUndo, getUndoSnapshot, getUndoSnapshot);
}

/** Subscribes only to the local site covering a side, if any. */
export function useSite(): SiteLayer | null {
  return useSyncExternalStore(subscribeSite, getSite, getSite);
}

export function useDividerDragging(): boolean {
  return useSyncExternalStore(subscribeDragging, isDividerDragging, isDividerDragging);
}

/** Whether the sidebar says Split view is shown, or null when no row can tell for this host. */
export function useSidebarScreen(hostId: string): boolean | null {
  const read = () => sidebarScreenFor(hostId);
  return useSyncExternalStore(subscribeSidebarReports, read, read);
}

/** True once the saved layout has been applied (or could not be read). */
export function useLayoutLoaded(): boolean {
  return useSyncExternalStore(subscribeLoaded, core.isHydrated, core.isHydrated);
}

/** Subscribes to transient split UI state (active side, picker, compare session, maximize). */
export function useSplitUi(): SplitUiState {
  return useSyncExternalStore(subscribeUi, getSplitUi, getSplitUi);
}

/** Subscribes only to the "Compare with…" session, so the sidebar ignores focus changes. */
export function useCompareSession(): CompareSession | null {
  return useSyncExternalStore(subscribeUi, getCompareSession, getCompareSession);
}

function getCompareSession(): CompareSession | null {
  return uiState.compareSession;
}

/** Subscribes to the side waiting for a session created in Paseo's native screen. */
export function usePendingNativeSession(): PendingNativeSession | null {
  return useSyncExternalStore(subscribeNative, getPendingNativeSession, getPendingNativeSession);
}

/** Subscribes to a pending Second opinion request initiated from another surface or plugin. */
export function usePendingSecondOpinion(): AgentTarget | null {
  return useSyncExternalStore(
    subscribeSecondOpinion,
    getPendingSecondOpinion,
    getPendingSecondOpinion,
  );
}

interface PersistenceWriter {
  scheduleSave(): void;
}

/** Ordered set of mounted persistence owners; the first entry writes and the next takes over on unmount. */
const writers = new Set<PersistenceWriter>();

function activeWriter(): PersistenceWriter | undefined {
  return writers.values().next().value;
}

/** Resets all module-level store state when the plugin unloads/reloads. */
export function resetStore() {
  core.reset();
  uiState = DEFAULT_SPLIT_UI;
  pickerFilters = DEFAULT_PICKER_FILTERS;
  pendingNative = null;
  pendingSecondOpinion = null;
  lastKnownCompact = null;
  currentHostId = null;
  activeSidebarReporters = 0;
  mountedScreens = 0;
  site = null;
  dividerDragging = false;
  sidebarReports.clear();
  writers.clear();
  stateListeners.clear();
  slotListeners.clear();
  ratioListeners.clear();
  orientationListeners.clear();
  composerListeners.clear();
  prefsListeners.clear();
  pickerFiltersListeners.clear();
  compactViewportListeners.clear();
  recentPairsListeners.clear();
  pinnedPairsListeners.clear();
  pinnedProjectsListeners.clear();
  collapsedGroupsListeners.clear();
  undoListeners.clear();
  uiListeners.clear();
  nativeListeners.clear();
  secondOpinionListeners.clear();
  loadedListeners.clear();
  siteListeners.clear();
  draggingListeners.clear();
  sidebarReportListeners.clear();
}

function toSettingsPayload(): LayoutSettings {
  const payload = core.toSettingsPayload();
  return {
    ...payload,
    groupSortBy: payload.groupSortBy ?? DEFAULT_PICKER_PREFS.groupSortBy,
    recentPairs: [...payload.recentPairs],
    pinnedPairs: [...payload.pinnedPairs],
    pinnedProjects: [...(payload.pinnedProjects ?? [])],
    collapsedGroups: [...(payload.collapsedGroups ?? [])],
  };
}

/**
 * Loads the saved layout into the store and saves the store's changes back, a moment after the
 * last one. Subscribes imperatively to the store, reconciles revision conflicts, flushes pending
 * edits if the last writer unmounts, and hands off ownership automatically otherwise.
 */
function useLayoutPersistence() {
  const settings = useSettings(layoutSettings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const writerRef = useRef<PersistenceWriter | null>(null);
  const lastRevisionRef = useRef<string | number | undefined>(undefined);
  const savingRef = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const clearTimer = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const flushSave = () => {
      if (savingRef.current) return;
      const currentSettings = settingsRef.current;
      if (currentSettings.status !== "ready" || !core.isHydrated()) return;
      if (core.matchesSaved(currentSettings.values)) {
        core.clearDirtyFlags();
        return;
      }
      savingRef.current = true;
      const revision = currentSettings.revision;
      void currentSettings
        .save(toSettingsPayload(), revision)
        .then((didSave) => {
          savingRef.current = false;
          if (didSave) {
            core.clearDirtyFlags();
            if (!disposed) scheduleSave();
          } else if (!disposed) {
            void settingsRef.current.reload();
          }
        })
        .catch(() => {
          savingRef.current = false;
        });
    };

    const scheduleSave = () => {
      if (disposed || activeWriter() !== writer) return;
      const latest = settingsRef.current;
      if (latest.status !== "ready" || !core.isHydrated()) return;
      if (core.matchesSaved(latest.values)) {
        clearTimer();
        core.clearDirtyFlags();
        return;
      }
      clearTimer();
      timer = setTimeout(() => {
        timer = null;
        if (disposed || activeWriter() !== writer) return;
        flushSave();
      }, 600);
    };

    const writer: PersistenceWriter = { scheduleSave };
    writerRef.current = writer;
    writers.add(writer);
    const unsubscribe = subscribeState(scheduleSave);
    scheduleSave();

    return () => {
      const hadPendingTimer = timer !== null;
      disposed = true;
      clearTimer();
      unsubscribe();
      const wasActive = activeWriter() === writer;
      writers.delete(writer);
      if (writerRef.current === writer) writerRef.current = null;
      if (wasActive) {
        const nextOwner = activeWriter();
        if (nextOwner) {
          nextOwner.scheduleSave();
        } else if (hadPendingTimer) {
          // Last writer unmounting with unsaved debounced edits: flush best-effort.
          flushSave();
        }
      }
    };
  }, []);

  useEffect(() => {
    if (settings.status === "ready") {
      if (!core.isHydrated()) {
        lastRevisionRef.current = settings.revision;
        core.hydrate(settings.values);
      } else if (settings.revision !== lastRevisionRef.current) {
        lastRevisionRef.current = settings.revision;
        core.reconcileReloaded(settings.values);
      }
      writerRef.current?.scheduleSave();
    } else if (settings.status === "error" || settings.status === "invalid") {
      // A document that failed to load must not block the session's own layout from being saved.
      core.giveUpHydration();
    }
  }, [settings]);
}

/** Zero-UI leaf component isolating `useSettings` transitions from visible screens. */
export const LayoutPersistence = memo(function LayoutPersistence() {
  useLayoutPersistence();
  return null;
});
