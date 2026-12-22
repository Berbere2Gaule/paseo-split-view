import { useSettings } from "@getpaseo/plugin/client";
import { memo, useEffect, useRef, useSyncExternalStore } from "react";
import { Dimensions } from "react-native";
import {
  createSplitStoreCore,
  DEFAULT_PICKER_PREFS,
  nextComposerMode,
  normalizeTarget,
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
  type SplitStoreChanges,
  type UndoSnapshot,
} from "../shared/logic";
import { layoutSettings, type LayoutSettings } from "../shared/settings";

export {
  applyForwardPrefix,
  assignAgent,
  buildProjectLabels,
  clampRatio,
  clampRatioForSize,
  commitCompareSession,
  composerPropFor,
  computeConversationLabels,
  createSplitStoreCore,
  DEFAULT_RATIOS,
  effectiveComposerProp,
  extractLastAssistantMessage,
  fold,
  formatProviderName,
  isPairPinned,
  MAX_PINNED_PAIRS,
  MAX_RECENT_PAIRS,
  mergeHydratedLayout,
  minPaneWidthForSize,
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
  shouldCaptureUndo,
  SIDES,
  sidePlacement,
  startCompareSession,
  targetHostId,
  targetKey,
  togglePinnedPair,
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
  type UndoSnapshot,
} from "../shared/logic";

export type SplitState = HydratableLayout;

export type PendingIntent =
  | { readonly id: number; readonly kind: "focus"; readonly focus: Side; readonly pick: boolean }
  | { readonly id: number; readonly kind: "compare"; readonly anchor: AgentTarget };

const COMPACT_WIDTH_FALLBACK = 768;

let pendingIntent: PendingIntent | null = null;
let intentSeq = 0;
let lastKnownCompact: boolean | null = null;

const stateListeners = new Set<() => void>();
const slotListeners = new Set<() => void>();
const ratioListeners = new Set<() => void>();
const orientationListeners = new Set<() => void>();
const composerListeners = new Set<() => void>();
const prefsListeners = new Set<() => void>();
const recentPairsListeners = new Set<() => void>();
const pinnedPairsListeners = new Set<() => void>();
const undoListeners = new Set<() => void>();
const intentListeners = new Set<() => void>();
const loadedListeners = new Set<() => void>();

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
  if (changes.undo) notify(undoListeners);
  if (changes.loaded) notify(loadedListeners);
  if (
    changes.slots ||
    changes.ratios ||
    changes.orientation ||
    changes.composer ||
    changes.prefs ||
    changes.recentPairs ||
    changes.pinnedPairs
  ) {
    notify(stateListeners);
  }
}

const core = createSplitStoreCore(dispatchChanges);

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

export function getState(): SplitState {
  return core.getState();
}

export function getSlots(): Slots {
  return core.getSlots();
}

export function getRatios(): SplitRatios {
  return core.getRatios();
}

export function getRatio(orientation: SplitOrientation = core.getOrientation()): number {
  return core.getRatios()[orientation];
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

export function getUndoSnapshot(): UndoSnapshot | null {
  return core.getUndoSnapshot();
}

export function setSlots(slots: Slots, fallbackHostId?: string, composer?: ComposerModes) {
  core.setSlots(slots, fallbackHostId, composer);
}

export function assignSlot(
  side: Side,
  target: AgentTarget | null,
  fallbackHostId?: string,
): Slots {
  return core.assignSlot(side, target, fallbackHostId);
}

export function placeAgent(target: AgentTarget, side: Side, fallbackHostId?: string): Slots {
  return core.assignSlot(side, target, fallbackHostId);
}

export function commitCompare(
  session: CompareSession,
  picked: AgentTarget,
  fallbackHostId?: string,
): boolean {
  return core.commitCompare(session, picked, fallbackHostId);
}

export function openPair(pair: RecentPair, fallbackHostId?: string) {
  core.openPair(pair, fallbackHostId);
}

export function swapSlotsAndModes() {
  core.swapSlotsAndModes();
}

export function undoLastChange(fallbackHostId?: string): boolean {
  return core.undoLastChange(fallbackHostId);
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
const subscribePinnedPairs = subscribeTo(pinnedPairsListeners);
const subscribeUndo = subscribeTo(undoListeners);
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

/** Subscribes only to the list of pinned conversation pairs. */
export function usePinnedPairs(): readonly RecentPair[] {
  return useSyncExternalStore(subscribePinnedPairs, getPinnedPairs, getPinnedPairs);
}

/** Subscribes only to the transient undo snapshot captured after removing or replacing a slot. */
export function useUndoSnapshot(): UndoSnapshot | null {
  return useSyncExternalStore(subscribeUndo, getUndoSnapshot, getUndoSnapshot);
}

/** True once the saved layout has been applied (or could not be read). */
export function useLayoutLoaded(): boolean {
  return useSyncExternalStore(subscribeLoaded, core.isHydrated, core.isHydrated);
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
  core.reset();
  pendingIntent = null;
  lastKnownCompact = null;
  writers.clear();
  stateListeners.clear();
  slotListeners.clear();
  ratioListeners.clear();
  orientationListeners.clear();
  composerListeners.clear();
  prefsListeners.clear();
  recentPairsListeners.clear();
  pinnedPairsListeners.clear();
  undoListeners.clear();
  intentListeners.clear();
  loadedListeners.clear();
}

function toSettingsPayload(): LayoutSettings {
  const payload = core.toSettingsPayload();
  return {
    ...payload,
    recentPairs: [...payload.recentPairs],
    pinnedPairs: [...payload.pinnedPairs],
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
