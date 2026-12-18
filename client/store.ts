import { useSettings } from "@getpaseo/plugin/client";
import { memo, useEffect, useRef, useSyncExternalStore } from "react";
import {
  clampRatio,
  composerPropFor,
  DEFAULT_COMPOSER_MODES,
  DEFAULT_ORIENTATION,
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  nextComposerMode,
  normalizeTarget,
  sameComposerModes,
  samePickerPrefs,
  sameTarget,
  withAgent,
  type AgentTarget,
  type ComposerMode,
  type ComposerModes,
  type PickerPrefs,
  type Side,
  type Slots,
  type SplitOrientation,
} from "../shared/logic";
import { layoutSettings, type LayoutSettings } from "../shared/settings";

export {
  clampRatio,
  composerPropFor,
  nextComposerMode,
  normalizeTarget,
  other,
  PLACEMENTS,
  placementOrientation,
  placementSide,
  sameComposerModes,
  samePickerPrefs,
  sameTarget,
  SIDES,
  sidePlacement,
  targetHostId,
  targetKey,
  withAgent,
  type AgentTarget,
  type ComposerMode,
  type ComposerModes,
  type Placement,
  type Side,
  type Slots,
  type SplitOrientation,
} from "../shared/logic";

export interface SplitState extends Slots {
  /** The share of the width (or height when stacked) the first conversation takes. */
  ratio: number;
  orientation: SplitOrientation;
  composer: ComposerModes;
  prefs: PickerPrefs;
}

export interface PendingIntent {
  readonly id: number;
  readonly focus: Side;
  readonly pick: boolean;
}

let currentSlots: Slots = { left: null, right: null };
let currentRatio: number = DEFAULT_RATIO;
let currentOrientation: SplitOrientation = DEFAULT_ORIENTATION;
let currentComposer: ComposerModes = DEFAULT_COMPOSER_MODES;
let currentPrefs: PickerPrefs = DEFAULT_PICKER_PREFS;
let current: SplitState = {
  left: null,
  right: null,
  ratio: DEFAULT_RATIO,
  orientation: DEFAULT_ORIENTATION,
  composer: DEFAULT_COMPOSER_MODES,
  prefs: DEFAULT_PICKER_PREFS,
};
let pendingIntent: PendingIntent | null = null;
let intentSeq = 0;
let hydrated = false;
let ratioChanged = false;
let orientationChanged = false;
let composerChanged = false;
let prefsChanged = false;

const stateListeners = new Set<() => void>();
const slotListeners = new Set<() => void>();
const ratioListeners = new Set<() => void>();
const orientationListeners = new Set<() => void>();
const composerListeners = new Set<() => void>();
const prefsListeners = new Set<() => void>();
const intentListeners = new Set<() => void>();
const loadedListeners = new Set<() => void>();

function notify(set: Set<() => void>) {
  for (const listener of set) listener();
}

function update(next: SplitState) {
  const leftChanged = !sameTarget(next.left, currentSlots.left);
  const rightChanged = !sameTarget(next.right, currentSlots.right);
  const slotsChanged = leftChanged || rightChanged;
  const didRatioChange = next.ratio !== currentRatio;
  const didOrientationChange = next.orientation !== currentOrientation;
  const didComposerChange = !sameComposerModes(next.composer, currentComposer);
  const didPrefsChange = !samePickerPrefs(next.prefs, currentPrefs);
  if (!slotsChanged && !didRatioChange && !didOrientationChange && !didComposerChange && !didPrefsChange) {
    return;
  }

  if (slotsChanged) {
    // Preserve unchanged side's target reference so memoized ConversationSlot on the other side never re-renders.
    currentSlots = {
      left: leftChanged ? next.left : currentSlots.left,
      right: rightChanged ? next.right : currentSlots.right,
    };
  }
  if (didRatioChange) currentRatio = next.ratio;
  if (didOrientationChange) currentOrientation = next.orientation;
  if (didComposerChange) currentComposer = next.composer;
  if (didPrefsChange) currentPrefs = next.prefs;
  current = {
    left: currentSlots.left,
    right: currentSlots.right,
    ratio: currentRatio,
    orientation: currentOrientation,
    composer: currentComposer,
    prefs: currentPrefs,
  };

  if (slotsChanged) notify(slotListeners);
  if (didRatioChange) notify(ratioListeners);
  if (didOrientationChange) notify(orientationListeners);
  if (didComposerChange) notify(composerListeners);
  if (didPrefsChange) notify(prefsListeners);
  notify(stateListeners);
}

export function getState(): SplitState {
  return current;
}

export function getSlots(): Slots {
  return currentSlots;
}

export function getRatio(): number {
  return currentRatio;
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

/** Applies a partial change on top of the current state; unchanged parts keep their identity. */
function patch(changes: Partial<SplitState>) {
  update({ ...current, ...changes });
}

export function setSlots(slots: Slots) {
  patch({ left: normalizeTarget(slots.left), right: normalizeTarget(slots.right) });
}

export function swapSlotsAndModes() {
  patch({
    left: currentSlots.right,
    right: currentSlots.left,
    composer: { left: currentComposer.right, right: currentComposer.left },
  });
}

export function setRatio(ratio: number) {
  ratioChanged = true;
  patch({ ratio: clampRatio(ratio) });
}

export function setOrientation(orientation: SplitOrientation) {
  orientationChanged = true;
  patch({ orientation });
}

export function toggleOrientation() {
  setOrientation(currentOrientation === "horizontal" ? "vertical" : "horizontal");
}

export function setComposerMode(side: Side, mode: ComposerMode) {
  composerChanged = true;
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
  pendingIntent = { id: ++intentSeq, focus, pick };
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

export function placeAgent(target: AgentTarget, side: Side, fallbackHostId?: string): Slots {
  const next = withAgent(currentSlots, target, side, fallbackHostId);
  setSlots(next);
  return next;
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

/** Applies the saved layout once, without undoing what the user already did in this session. */
function hydrate(saved: LayoutSettings) {
  if (hydrated) return;
  hydrated = true;
  const empty = currentSlots.left === null && currentSlots.right === null;
  const savedSlots = fromSettings(saved);
  update({
    left: empty ? savedSlots.left : currentSlots.left,
    right: empty ? savedSlots.right : currentSlots.right,
    ratio: ratioChanged ? currentRatio : clampRatio(saved.ratio),
    orientation: orientationChanged ? currentOrientation : saved.orientation,
    composer: composerChanged ? currentComposer : composerFromSettings(saved),
    prefs: prefsChanged ? currentPrefs : prefsFromSettings(saved),
  });
  notify(loadedListeners);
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
const subscribeIntent = subscribeTo(intentListeners);
const subscribeLoaded = subscribeTo(loadedListeners);

/** Subscribes only to left/right slots so dragging the divider never re-renders the sidebar. */
export function useSplitSlots(): Slots {
  return useSyncExternalStore(subscribeSlots, getSlots, getSlots);
}

/** Subscribes only to the split ratio. */
export function useSplitRatio(): number {
  return useSyncExternalStore(subscribeRatio, getRatio, getRatio);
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

/** True once the saved layout has been applied (or could not be read). */
export function useLayoutLoaded(): boolean {
  return useSyncExternalStore(subscribeLoaded, isLayoutLoaded, isLayoutLoaded);
}

/** Subscribes to one-shot focus/pick intents dispatched from header buttons or actions. */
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
  currentRatio = DEFAULT_RATIO;
  currentOrientation = DEFAULT_ORIENTATION;
  currentComposer = DEFAULT_COMPOSER_MODES;
  currentPrefs = DEFAULT_PICKER_PREFS;
  current = {
    left: null,
    right: null,
    ratio: DEFAULT_RATIO,
    orientation: DEFAULT_ORIENTATION,
    composer: DEFAULT_COMPOSER_MODES,
    prefs: DEFAULT_PICKER_PREFS,
  };
  pendingIntent = null;
  hydrated = false;
  ratioChanged = false;
  orientationChanged = false;
  composerChanged = false;
  prefsChanged = false;
  writers.clear();
  stateListeners.clear();
  slotListeners.clear();
  ratioListeners.clear();
  orientationListeners.clear();
  composerListeners.clear();
  prefsListeners.clear();
  intentListeners.clear();
  loadedListeners.clear();
}

function matchesSaved(saved: LayoutSettings, state: SplitState): boolean {
  const savedSlots = fromSettings(saved);
  return (
    sameTarget(savedSlots.left, state.left) &&
    sameTarget(savedSlots.right, state.right) &&
    saved.ratio === state.ratio &&
    saved.orientation === state.orientation &&
    sameComposerModes(composerFromSettings(saved), state.composer) &&
    samePickerPrefs(prefsFromSettings(saved), state.prefs)
  );
}

/**
 * Loads the saved layout into the store and saves the store's changes back, a moment after the
 * last one. Subscribes imperatively to the store and hands off ownership automatically if the
 * active writer unmounts. Render `<LayoutPersistence />` instead of calling this hook directly
 * inside UI components so settings load/save transitions never re-render the visible tree.
 */
function useLayoutPersistence() {
  const settings = useSettings(layoutSettings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const writerRef = useRef<PersistenceWriter | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const clearTimer = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const scheduleSave = () => {
      if (disposed || activeWriter() !== writer) return;
      const latest = settingsRef.current;
      if (latest.status !== "ready" || !hydrated) return;
      if (matchesSaved(latest.values, getState())) {
        clearTimer();
        return;
      }
      clearTimer();
      timer = setTimeout(() => {
        timer = null;
        if (disposed || activeWriter() !== writer) return;
        const currentSettings = settingsRef.current;
        if (currentSettings.status !== "ready" || !hydrated) return;
        const latestState = getState();
        if (matchesSaved(currentSettings.values, latestState)) return;
        const revision = currentSettings.revision;
        void currentSettings
          .save(
            {
              left: latestState.left?.agentId ?? null,
              leftHost: latestState.left?.hostId ?? null,
              right: latestState.right?.agentId ?? null,
              rightHost: latestState.right?.hostId ?? null,
              ratio: latestState.ratio,
              orientation: latestState.orientation,
              leftComposer: latestState.composer.left,
              rightComposer: latestState.composer.right,
              groupBy: latestState.prefs.groupBy,
              sortBy: latestState.prefs.sortBy,
              showSubagents: latestState.prefs.showSubagents,
              showPreview: latestState.prefs.showPreview,
              showTimestamps: latestState.prefs.showTimestamps,
            },
            revision,
          )
          .then((didSave) => {
            if (!didSave && !disposed) void settingsRef.current.reload();
          });
      }, 600);
    };

    const writer: PersistenceWriter = { scheduleSave };
    writerRef.current = writer;
    writers.add(writer);
    const unsubscribe = subscribeState(scheduleSave);
    scheduleSave();

    return () => {
      disposed = true;
      clearTimer();
      unsubscribe();
      const wasActive = activeWriter() === writer;
      writers.delete(writer);
      if (writerRef.current === writer) writerRef.current = null;
      if (wasActive) activeWriter()?.scheduleSave();
    };
  }, []);

  useEffect(() => {
    if (settings.status === "ready") {
      hydrate(settings.values);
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
