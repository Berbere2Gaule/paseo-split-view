export const MIN_RATIO = 0.2;
export const MAX_RATIO = 0.8;
export const DEFAULT_RATIO = 0.5;

export const GROUP_BY_VALUES = ["none", "workspace", "project", "host"] as const;
export type GroupBy = (typeof GROUP_BY_VALUES)[number];

export const SORT_BY_VALUES = ["recent", "title"] as const;
export type SortBy = (typeof SORT_BY_VALUES)[number];

export const ORIENTATION_VALUES = ["horizontal", "vertical"] as const;
export type SplitOrientation = (typeof ORIENTATION_VALUES)[number];
export const DEFAULT_ORIENTATION: SplitOrientation = "horizontal";

/** "full" shows Paseo's normal composer; "watch" is read-only, with no composer at all. */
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
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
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
  const normalized = normalizeTarget(target);
  if (!normalized) return slots;
  const previous = slots[side];
  const next: Slots = { left: slots.left, right: slots.right };
  if (sameTarget(slots[other(side)], normalized, fallbackHostId)) next[other(side)] = null;
  if (previous && !sameTarget(previous, normalized, fallbackHostId) && next[other(side)] === null) {
    next[other(side)] = previous;
  }
  next[side] = normalized;
  return next;
}
