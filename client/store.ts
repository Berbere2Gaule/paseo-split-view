import { useSettings } from "@getpaseo/plugin/client";
import { memo, useEffect, useRef, useSyncExternalStore } from "react";
import { Dimensions } from "react-native";
import {
  assignAgent,
  clampRatio,
  commitCompareSession,
  DEFAULT_COMPOSER_MODES,
  DEFAULT_ORIENTATION,
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIOS,
  mergeHydratedLayout,
  nextComposerMode,
  normalizeTarget,
  recordRecentPair,
  sameComposerModes,
  samePickerPrefs,
  sameRatios,
  sameRecentPairs,
  sameTarget,
  type AgentTarget,
  type CompareSession,
  type ComposerMode,
  type ComposerModes,
  type HydratableLayout,
  type PickerPrefs,
  type RecentPair,
  type Side,
  type Slots,
  type SplitOrientation,
  type SplitRatios,
} from "../shared/logic";
import { layoutSettings, type LayoutSettings } from "../shared/settings";

export {
  assignAgent,
  buildProjectLabels,
  clampRatio,
  clampRatioForSize,
  commitCompareSession,
  composerPropFor,
  computeConversationLabels,
  DEFAULT_RATIOS,
  effectiveComposerProp,
  extractLastAssistantMessage,
  fold,
  formatProviderName,
  MAX_RECENT_PAIRS,
  mergeHydratedLayout,
  nextComposerMode,
  normalizeTarget,
  other,
  PLACEMENTS,
  placementOrientation,
  placementSide,
  recordRecentPair,
  resolveSelectableProviders,
  sameComposerModes,
  samePairMembers,
  samePickerPrefs,
  sameRatios,
  sameRecentPair,
  sameRecentPairs,
  sameTarget,
  SIDES,
  sidePlacement,
  startCompareSession,
  targetHostId,
  targetKey,
  withAgent,
  type AgentTarget,
  type CompareSession,
  type ComposerMode,
  type ComposerModes,
  type ConversationLabelInput,
  type ConversationLabels,
  type Placement,
  type ProjectGroupEntry,
  type ProjectOption,
  type ProviderModelChoice,
  type RawProviderEntry,
  type RecentPair,
  type ResolvedModel,
  type ResolvedProvider,
  type Side,
  type Slots,
  type SplitOrientation,
  type SplitRatios,
  type TimelineEntryLike,
} from "../shared/logic";

export interface SplitState extends Slots {
  /** The share of width (horizontal) and height (vertical) the first conversation takes. */
  ratios: SplitRatios;
  orientation: SplitOrientation;
  composer: ComposerModes;
  prefs: PickerPrefs;
  recentPairs: readonly RecentPair[];
}

export type PendingIntent =
  | { readonly id: number; readonly kind: "focus"; readonly focus: Side; readonly pick: boolean }
  | { readonly id: number; readonly kind: "compare"; readonly anchor: AgentTarget };

const EMPTY_RECENT_PAIRS: readonly RecentPair[] = [];
const COMPACT_WIDTH_FALLBACK = 768;

let currentSlots: Slots = { left: null, right: null };
let currentRatios: SplitRatios = DEFAULT_RATIOS;
let currentOrientation: SplitOrientation = DEFAULT_ORIENTATION;
let currentComposer: ComposerModes = DEFAULT_COMPOSER_MODES;
let currentPrefs: PickerPrefs = DEFAULT_PICKER_PREFS;
let currentRecentPairs: readonly RecentPair[] = EMPTY_RECENT_PAIRS;
let current: SplitState = {
  left: null,
  right: null,
  ratios: DEFAULT_RATIOS,
  orientation: DEFAULT_ORIENTATION,
  composer: DEFAULT_COMPOSER_MODES,
  prefs: DEFAULT_PICKER_PREFS,
  recentPairs: EMPTY_RECENT_PAIRS,
};
let pendingIntent: PendingIntent | null = null;
let intentSeq = 0;
let hydrated = false;
let leftChanged = false;
let rightChanged = false;
let horizontalRatioChanged = false;
let verticalRatioChanged = false;
let orientationChanged = false;
let leftComposerChanged = false;
let rightComposerChanged = false;
let prefsChanged = false;
let recentPairsChanged = false;
let lastKnownCompact: boolean | null = null;

const stateListeners = new Set<() => void>();
const slotListeners = new Set<() => void>();
const ratioListeners = new Set<() => void>();
const orientationListeners = new Set<() => void>();
const composerListeners = new Set<() => void>();
const prefsListeners = new Set<() => void>();
const recentPairsListeners = new Set<() => void>();
const intentListeners = new Set<() => void>();
const loadedListeners = new Set<() => void>();

function notify(set: Set<() => void>) {
  for (const listener of set) listener();
}

export function setCompactViewport(compact: boolean) {
  lastKnownCompact = compact;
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

function update(next: SplitState) {
  const leftDiff = !sameTarget(next.left, currentSlots.left);
  const rightDiff = !sameTarget(next.right, currentSlots.right);
  const slotsChanged = leftDiff || rightDiff;
  const didRatioChange = !sameRatios(next.ratios, currentRatios);
  const didOrientationChange = next.orientation !== currentOrientation;
  const didComposerChange = !sameComposerModes(next.composer, currentComposer);
  const didPrefsChange = !samePickerPrefs(next.prefs, currentPrefs);
  const didRecentPairsChange = !sameRecentPairs(next.recentPairs, currentRecentPairs);
  if (
    !slotsChanged &&
    !didRatioChange &&
    !didOrientationChange &&
    !didComposerChange &&
    !didPrefsChange &&
    !didRecentPairsChange
  ) {
    return;
  }

  if (slotsChanged) {
    // Preserve unchanged side's target reference so memoized ConversationSlot on the other side never re-renders.
    currentSlots = {
      left: leftDiff ? next.left : currentSlots.left,
      right: rightDiff ? next.right : currentSlots.right,
    };
  }
  if (didRatioChange) currentRatios = next.ratios;
  if (didOrientationChange) currentOrientation = next.orientation;
  if (didComposerChange) currentComposer = next.composer;
  if (didPrefsChange) currentPrefs = next.prefs;
  if (didRecentPairsChange) currentRecentPairs = next.recentPairs;
  current = {
    left: currentSlots.left,
    right: currentSlots.right,
    ratios: currentRatios,
    orientation: currentOrientation,
    composer: currentComposer,
    prefs: currentPrefs,
    recentPairs: currentRecentPairs,
  };

  if (slotsChanged) notify(slotListeners);
  if (didRatioChange) notify(ratioListeners);
  if (didOrientationChange) notify(orientationListeners);
  if (didComposerChange) notify(composerListeners);
  if (didPrefsChange) notify(prefsListeners);
  if (didRecentPairsChange) notify(recentPairsListeners);
  notify(stateListeners);
}

export function getState(): SplitState {
  return current;
}

export function getSlots(): Slots {
  return currentSlots;
}

export function getRatios(): SplitRatios {
  return currentRatios;
}

export function getRatio(orientation: SplitOrientation = currentOrientation): number {
  return currentRatios[orientation];
}

export function getOrientation(): SplitOrientation {
  return currentOrientation;
}

export function getComposerModes(): ComposerModes {
  return currentComposer;
}

export function getPickerPrefs(): PickerPrefs {
  return currentPrefs;
}

export function getRecentPairs(): readonly RecentPair[] {
  return currentRecentPairs;
}

/** Applies a partial change on top of the current state; unchanged parts keep their identity. */
function patch(changes: Partial<SplitState>) {
  update({ ...current, ...changes });
}

export function setSlots(slots: Slots, fallbackHostId?: string, composer?: ComposerModes) {
  const left = normalizeTarget(slots.left);
  const right = normalizeTarget(slots.right);
  if (!sameTarget(left, currentSlots.left, fallbackHostId)) leftChanged = true;
  if (!sameTarget(right, currentSlots.right, fallbackHostId)) rightChanged = true;
  if (composer) {
    if (composer.left !== currentComposer.left) leftComposerChanged = true;
    if (composer.right !== currentComposer.right) rightComposerChanged = true;
  }
  const nextRecent = recordRecentPair(currentRecentPairs, left, right, fallbackHostId);
  if (nextRecent !== currentRecentPairs) recentPairsChanged = true;
  patch({
    left,
    right,
    ...(composer ? { composer } : {}),
    recentPairs: nextRecent,
  });
}

export function assignSlot(
  side: Side,
  target: AgentTarget | null,
  fallbackHostId?: string,
): Slots {
  const result = assignAgent(currentSlots, currentComposer, target, side, fallbackHostId);
  if (!sameTarget(result.left, currentSlots.left, fallbackHostId)) leftChanged = true;
  if (!sameTarget(result.right, currentSlots.right, fallbackHostId)) rightChanged = true;
  if (result.composer.left !== currentComposer.left) leftComposerChanged = true;
  if (result.composer.right !== currentComposer.right) rightComposerChanged = true;
  const nextRecent = recordRecentPair(currentRecentPairs, result.left, result.right, fallbackHostId);
  if (nextRecent !== currentRecentPairs) recentPairsChanged = true;
  patch({
    left: result.left,
    right: result.right,
    composer: result.composer,
    recentPairs: nextRecent,
  });
  return { left: result.left, right: result.right };
}

export function placeAgent(target: AgentTarget, side: Side, fallbackHostId?: string): Slots {
  return assignSlot(side, target, fallbackHostId);
}

export function commitCompare(
  session: CompareSession,
  picked: AgentTarget,
  fallbackHostId?: string,
): boolean {
  const committed = commitCompareSession(
    currentSlots,
    currentComposer,
    session,
    picked,
    fallbackHostId,
  );
  if (!committed) return false;
  leftChanged = true;
  rightChanged = true;
  leftComposerChanged = true;
  rightComposerChanged = true;
  const nextRecent = recordRecentPair(
    currentRecentPairs,
    committed.left,
    committed.right,
    fallbackHostId,
  );
  if (nextRecent !== currentRecentPairs) recentPairsChanged = true;
  patch({
    left: committed.left,
    right: committed.right,
    composer: committed.composer,
    recentPairs: nextRecent,
  });
  return true;
}

export function openPair(pair: RecentPair, fallbackHostId?: string) {
  leftChanged = true;
  rightChanged = true;
  setSlots({ left: pair.left, right: pair.right }, fallbackHostId);
}

export function swapSlotsAndModes() {
  leftChanged = true;
  rightChanged = true;
  leftComposerChanged = true;
  rightComposerChanged = true;
  patch({
    left: currentSlots.right,
    right: currentSlots.left,
    composer: { left: currentComposer.right, right: currentComposer.left },
  });
}

export function setRatio(ratio: number, orientation: SplitOrientation = currentOrientation) {
  if (orientation === "horizontal") horizontalRatioChanged = true;
  else verticalRatioChanged = true;
  patch({ ratios: { ...currentRatios, [orientation]: clampRatio(ratio) } });
}

export function setOrientation(orientation: SplitOrientation) {
  orientationChanged = true;
  patch({ orientation });
}

export function toggleOrientation() {
  setOrientation(currentOrientation === "horizontal" ? "vertical" : "horizontal");
}

export function setComposerMode(side: Side, mode: ComposerMode) {
  if (side === "left") leftComposerChanged = true;
  else rightComposerChanged = true;
  patch({ composer: { ...currentComposer, [side]: mode } });
}

export function cycleComposerMode(side: Side) {
  setComposerMode(side, nextComposerMode(currentComposer[side]));
}

export function setPickerPrefs(changes: Partial<PickerPrefs>) {
  prefsChanged = true;
  patch({ prefs: { ...currentPrefs, ...changes } });
}

export function resetPickerPrefs() {
  setPickerPrefs(DEFAULT_PICKER_PREFS);
}

/** Queues a focus/pick intent for SplitScreen without changing screen route params. */
export function requestSplitIntent(focus: Side, pick = false) {
  pendingIntent = { id: ++intentSeq, kind: "focus", focus, pick };
  notify(intentListeners);
}

/** Queues a non-destructive "Compare with…" session anchored on `anchor`. */
export function requestCompareIntent(anchor: AgentTarget) {
  const normalized = normalizeTarget(anchor);
  if (!normalized) return;
  pendingIntent = { id: ++intentSeq, kind: "compare", anchor: normalized };
  notify(intentListeners);
}

export function getPendingIntent(): PendingIntent | null {
  return pendingIntent;
}

export function clearPendingIntent(id: number) {
  if (pendingIntent?.id === id) {
    pendingIntent = null;
    notify(intentListeners);
  }
}

function fromSettings(saved: LayoutSettings): Slots {
  return {
    left: saved.left ? normalizeTarget({ agentId: saved.left, hostId: saved.leftHost }) : null,
    right: saved.right ? normalizeTarget({ agentId: saved.right, hostId: saved.rightHost }) : null,
  };
}

function prefsFromSettings(saved: LayoutSettings): PickerPrefs {
  return {
    groupBy: saved.groupBy,
    sortBy: saved.sortBy,
    showSubagents: saved.showSubagents,
    showPreview: saved.showPreview,
    showTimestamps: saved.showTimestamps,
  };
}

function composerFromSettings(saved: LayoutSettings): ComposerModes {
  return {
    left: saved.leftComposer,
    right: saved.rightComposer,
  };
}

function recentPairsFromSettings(saved: LayoutSettings): RecentPair[] {
  const result: RecentPair[] = [];
  for (const entry of saved.recentPairs) {
    const left = normalizeTarget({ agentId: entry.left, hostId: entry.leftHost });
    const right = normalizeTarget({ agentId: entry.right, hostId: entry.rightHost });
    if (left && right && !sameTarget(left, right)) {
      result.push({ left, right });
    }
  }
  return result;
}

function savedToLayout(saved: LayoutSettings): HydratableLayout {
  const slots = fromSettings(saved);
  return {
    left: slots.left,
    right: slots.right,
    ratios: {
      horizontal: clampRatio(saved.ratio),
      vertical: clampRatio(saved.verticalRatio),
    },
    orientation: saved.orientation,
    composer: composerFromSettings(saved),
    prefs: prefsFromSettings(saved),
    recentPairs: recentPairsFromSettings(saved),
  };
}

function clearDirtyFlags() {
  leftChanged = false;
  rightChanged = false;
  horizontalRatioChanged = false;
  verticalRatioChanged = false;
  orientationChanged = false;
  leftComposerChanged = false;
  rightComposerChanged = false;
  prefsChanged = false;
  recentPairsChanged = false;
}

function currentDirtyFlags() {
  return {
    left: leftChanged,
    right: rightChanged,
    horizontalRatio: horizontalRatioChanged,
    verticalRatio: verticalRatioChanged,
    orientation: orientationChanged,
    leftComposer: leftComposerChanged,
    rightComposer: rightComposerChanged,
    prefs: prefsChanged,
    recentPairs: recentPairsChanged,
  };
}

/** Applies the saved layout side-by-side without undoing any user changes made earlier in this session. */
function hydrate(saved: LayoutSettings) {
  if (hydrated) return;
  hydrated = true;
  const merged = mergeHydratedLayout(current, savedToLayout(saved), currentDirtyFlags());
  update({
    left: merged.left,
    right: merged.right,
    ratios: merged.ratios,
    orientation: merged.orientation,
    composer: merged.composer,
    prefs: merged.prefs,
    recentPairs: merged.recentPairs,
  });
  notify(loadedListeners);
}

/** Reconciles reloaded settings after a revision conflict, preserving locally modified fields. */
function reconcileReloaded(saved: LayoutSettings) {
  const merged = mergeHydratedLayout(current, savedToLayout(saved), currentDirtyFlags());
  update({
    left: merged.left,
    right: merged.right,
    ratios: merged.ratios,
    orientation: merged.orientation,
    composer: merged.composer,
    prefs: merged.prefs,
    recentPairs: merged.recentPairs,
  });
}

/** For a saved layout that cannot be read: the session's own layout may be saved from now on. */
function giveUpHydration() {
  if (hydrated) return;
  hydrated = true;
  notify(loadedListeners);
}

function isLayoutLoaded(): boolean {
  return hydrated;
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
const subscribeRecentPairs = subscribeTo(recentPairsListeners);
const subscribeIntent = subscribeTo(intentListeners);
const subscribeLoaded = subscribeTo(loadedListeners);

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

/** Subscribes only to the list of recently opened conversation pairs. */
export function useRecentPairs(): readonly RecentPair[] {
  return useSyncExternalStore(subscribeRecentPairs, getRecentPairs, getRecentPairs);
}

/** True once the saved layout has been applied (or could not be read). */
export function useLayoutLoaded(): boolean {
  return useSyncExternalStore(subscribeLoaded, isLayoutLoaded, isLayoutLoaded);
}

/** Subscribes to one-shot focus/pick/compare intents dispatched from header buttons or actions. */
export function usePendingIntent(): PendingIntent | null {
  return useSyncExternalStore(subscribeIntent, getPendingIntent, getPendingIntent);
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
  currentSlots = { left: null, right: null };
  currentRatios = DEFAULT_RATIOS;
  currentOrientation = DEFAULT_ORIENTATION;
  currentComposer = DEFAULT_COMPOSER_MODES;
  currentPrefs = DEFAULT_PICKER_PREFS;
  currentRecentPairs = EMPTY_RECENT_PAIRS;
  current = {
    left: null,
    right: null,
    ratios: DEFAULT_RATIOS,
    orientation: DEFAULT_ORIENTATION,
    composer: DEFAULT_COMPOSER_MODES,
    prefs: DEFAULT_PICKER_PREFS,
    recentPairs: EMPTY_RECENT_PAIRS,
  };
  pendingIntent = null;
  hydrated = false;
  lastKnownCompact = null;
  clearDirtyFlags();
  writers.clear();
  stateListeners.clear();
  slotListeners.clear();
  ratioListeners.clear();
  orientationListeners.clear();
  composerListeners.clear();
  prefsListeners.clear();
  recentPairsListeners.clear();
  intentListeners.clear();
  loadedListeners.clear();
}

function matchesSaved(saved: LayoutSettings, state: SplitState): boolean {
  const savedSlots = fromSettings(saved);
  return (
    sameTarget(savedSlots.left, state.left) &&
    sameTarget(savedSlots.right, state.right) &&
    saved.ratio === state.ratios.horizontal &&
    saved.verticalRatio === state.ratios.vertical &&
    saved.orientation === state.orientation &&
    sameComposerModes(composerFromSettings(saved), state.composer) &&
    samePickerPrefs(prefsFromSettings(saved), state.prefs) &&
    sameRecentPairs(recentPairsFromSettings(saved), state.recentPairs)
  );
}

function toSettingsPayload(state: SplitState): LayoutSettings {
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
    sortBy: state.prefs.sortBy,
    showSubagents: state.prefs.showSubagents,
    showPreview: state.prefs.showPreview,
    showTimestamps: state.prefs.showTimestamps,
    recentPairs: state.recentPairs.map((pair) => ({
      left: pair.left.agentId,
      leftHost: pair.left.hostId ?? null,
      right: pair.right.agentId,
      rightHost: pair.right.hostId ?? null,
    })),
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
      if (currentSettings.status !== "ready" || !hydrated) return;
      const latestState = getState();
      if (matchesSaved(currentSettings.values, latestState)) {
        clearDirtyFlags();
        return;
      }
      savingRef.current = true;
      const revision = currentSettings.revision;
      void currentSettings
        .save(toSettingsPayload(latestState), revision)
        .then((didSave) => {
          savingRef.current = false;
          if (didSave) {
            clearDirtyFlags();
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
      if (latest.status !== "ready" || !hydrated) return;
      if (matchesSaved(latest.values, getState())) {
        clearTimer();
        clearDirtyFlags();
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
      if (!hydrated) {
        lastRevisionRef.current = settings.revision;
        hydrate(settings.values);
      } else if (settings.revision !== lastRevisionRef.current) {
        lastRevisionRef.current = settings.revision;
        reconcileReloaded(settings.values);
      }
      writerRef.current?.scheduleSave();
    } else if (settings.status === "error" || settings.status === "invalid") {
      // A document that failed to load must not block the session's own layout from being saved.
      giveUpHydration();
    }
  }, [settings]);
}

/** Zero-UI leaf component isolating `useSettings` transitions from visible screens. */
export const LayoutPersistence = memo(function LayoutPersistence() {
  useLayoutPersistence();
  return null;
});
