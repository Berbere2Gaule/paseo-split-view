import type { AgentTarget, Placement, SplitOrientation } from "./store";

/**
 * Lets another plugin send a conversation here, such as the session menu of paseo-sidebar. Paseo has
 * no API for one plugin to run another's action, so Split view publishes two functions in a shared
 * in-memory registry. Nothing leaves the app, and nothing changes when no other plugin reads it.
 *
 * Keep the key and the shapes in step with client/split-bridge.ts in paseo-sidebar. A breaking
 * change needs a new version in the key.
 */
const REGISTRY_KEY = Symbol.for("paseo-split-view/bridge@1");
const SPLIT_STATE_KEY = Symbol.for("paseo-split-view/state@1");
const SIDEBAR_HOSTS_KEY = Symbol.for("paseo-sidebar/hosts@1");

export interface SplitViewBridge {
  /** Anchors the conversation and asks for the second one, without touching the current pair. */
  compare(target: AgentTarget): void;
  /** Shows the conversation on one side of the split. */
  send(target: AgentTarget, placement: Placement): void;
  /** Opens Split view with the Second opinion / Fork modal ready for `target`. */
  secondOpinion?(target: AgentTarget): void;
}

/**
 * Publishes this running installation and returns its removal. A list, because Split view can run
 * from several hosts at once: when one stops, readers fall back to another.
 */
export function publishBridge(bridge: SplitViewBridge): () => void {
  const shared = globalThis as Record<symbol, unknown>;
  const current = shared[REGISTRY_KEY];
  const registry: SplitViewBridge[] = Array.isArray(current) ? current : [];
  shared[REGISTRY_KEY] = registry;
  registry.push(bridge);
  return () => {
    const index = registry.indexOf(bridge);
    if (index !== -1) registry.splice(index, 1);
  };
}

/** Optional read-only host badges (icon + color) published by paseo-sidebar. */
export interface SidebarHostStyle {
  readonly icon: string;
  readonly color: string;
}

interface SidebarHostsChannel {
  snapshot: ReadonlyMap<string, SidebarHostStyle>;
  readonly sources: Map<symbol, ReadonlyMap<string, SidebarHostStyle>>;
  readonly listeners: Set<() => void>;
}

const EMPTY_HOST_STYLES: ReadonlyMap<string, SidebarHostStyle> = new Map();

function getSidebarHostsChannel(): SidebarHostsChannel {
  const shared = globalThis as Record<symbol, unknown>;
  const existing = shared[SIDEBAR_HOSTS_KEY] as Partial<SidebarHostsChannel> | undefined;
  if (
    existing &&
    existing.snapshot instanceof Map &&
    existing.sources instanceof Map &&
    existing.listeners instanceof Set
  ) {
    return existing as SidebarHostsChannel;
  }
  const channel: SidebarHostsChannel = {
    snapshot: EMPTY_HOST_STYLES,
    sources: new Map(),
    listeners: new Set(),
  };
  shared[SIDEBAR_HOSTS_KEY] = channel;
  return channel;
}

/** Immutable map of `serverId -> { icon, color }`, empty when paseo-sidebar is not active. */
export function getSidebarHostStyles(): ReadonlyMap<string, SidebarHostStyle> {
  return getSidebarHostsChannel().snapshot;
}

/** Subscribes to changes in paseo-sidebar's host badges (load-order and hot-reload safe). */
export function subscribeSidebarHostStyles(listener: () => void): () => void {
  const channel = getSidebarHostsChannel();
  channel.listeners.add(listener);
  return () => {
    channel.listeners.delete(listener);
  };
}

export interface SplitSlotState {
  readonly agentId: string;
  readonly hostId: string;
  /** Opaque `WorkspaceRef.key` from Paseo, or null while the agent snapshot is loading. */
  readonly workspaceKey: string | null;
}

export interface SplitViewState {
  /** True only while Split view is the active screen. */
  readonly active: boolean;
  readonly orientation: SplitOrientation;
  readonly left: SplitSlotState | null;
  readonly right: SplitSlotState | null;
}

export const INACTIVE_SPLIT_STATE: SplitViewState = {
  active: false,
  orientation: "horizontal",
  left: null,
  right: null,
};

interface SplitStateChannel {
  snapshot: SplitViewState;
  readonly sources: Map<symbol, SplitViewState>;
  readonly listeners: Set<() => void>;
}

function sameSlotState(a: SplitSlotState | null, b: SplitSlotState | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.agentId === b.agentId && a.hostId === b.hostId && a.workspaceKey === b.workspaceKey;
}

export function sameSplitViewState(a: SplitViewState, b: SplitViewState): boolean {
  if (a === b) return true;
  return (
    a.active === b.active &&
    a.orientation === b.orientation &&
    sameSlotState(a.left, b.left) &&
    sameSlotState(a.right, b.right)
  );
}

function getSplitStateChannel(): SplitStateChannel {
  const shared = globalThis as Record<symbol, unknown>;
  const existing = shared[SPLIT_STATE_KEY] as Partial<SplitStateChannel> | undefined;
  if (
    existing &&
    existing.snapshot &&
    typeof existing.snapshot === "object" &&
    existing.sources instanceof Map &&
    existing.listeners instanceof Set
  ) {
    return existing as SplitStateChannel;
  }
  const channel: SplitStateChannel = {
    snapshot: INACTIVE_SPLIT_STATE,
    sources: new Map(),
    listeners: new Set(),
  };
  shared[SPLIT_STATE_KEY] = channel;
  return channel;
}

function recomputeSplitSnapshot(channel: SplitStateChannel) {
  let next: SplitViewState = INACTIVE_SPLIT_STATE;
  let lastAny: SplitViewState | null = null;
  let lastActive: SplitViewState | null = null;
  for (const state of channel.sources.values()) {
    lastAny = state;
    if (state.active) lastActive = state;
  }
  next = lastActive ?? lastAny ?? INACTIVE_SPLIT_STATE;
  if (sameSplitViewState(channel.snapshot, next)) return;
  channel.snapshot = next;
  for (const listener of channel.listeners) {
    try {
      listener();
    } catch {
      // Never let an external reader break Split view updates.
    }
  }
}

export interface SplitStatePublisher {
  update(next: SplitViewState): void;
  remove(): void;
}

/** Publishes Split view's active screen & slot state for optional readers like paseo-sidebar. */
export function createSplitStatePublisher(): SplitStatePublisher {
  const token = Symbol("paseo-split-view/state-source");
  let disposed = false;
  return {
    update(next) {
      if (disposed) return;
      const channel = getSplitStateChannel();
      const prev = channel.sources.get(token);
      if (prev && sameSplitViewState(prev, next)) return;
      channel.sources.set(token, next);
      recomputeSplitSnapshot(channel);
    },
    remove() {
      if (disposed) return;
      disposed = true;
      const channel = getSplitStateChannel();
      if (channel.sources.delete(token)) {
        recomputeSplitSnapshot(channel);
      }
    },
  };
}

export function getSplitPublishedState(): SplitViewState {
  return getSplitStateChannel().snapshot;
}

export function subscribeSplitPublishedState(listener: () => void): () => void {
  const channel = getSplitStateChannel();
  channel.listeners.add(listener);
  return () => {
    channel.listeners.delete(listener);
  };
}
