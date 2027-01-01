import type { PluginScreenProps } from "@getpaseo/plugin/client";
import type { ComponentType } from "react";

/**
 * Reads what paseo-easy-browser publishes, to show a local site beside a conversation. Without that
 * plugin the channel stays empty and nothing is offered.
 *
 * Keep the key and the shapes in step with client/bridge.ts in paseo-easy-browser. Optional fields
 * may be added; anything else needs a new version in the key.
 */
const BROWSER_KEY = Symbol.for("paseo-easy-browser/bridge@1");

export interface BrowserWorkspaceTarget {
  readonly workspaceId: string;
  /** Null when it is not known. */
  readonly directory: string | null;
}

export interface BrowserSiteProps {
  /** Stable for one place, different for two places shown together. */
  readonly viewId: string;
  readonly workspace: BrowserWorkspaceTarget | null;
  readonly theme: PluginScreenProps["theme"];
  readonly layout: PluginScreenProps["layout"];
  /** False when the place is hidden: the video stops, the page stays where it was. */
  readonly active: boolean;
}

/** One for each host where Easy Browser runs. */
export interface EasyBrowserEntry {
  readonly hostId: string;
  readonly Site: ComponentType<BrowserSiteProps>;
}

interface EasyBrowserChannel {
  snapshot: readonly EasyBrowserEntry[];
  readonly sources: Map<symbol, EasyBrowserEntry>;
  readonly listeners: Set<() => void>;
}

/** The first plugin loaded creates the channel, publisher or reader. */
function getChannel(): EasyBrowserChannel {
  const shared = globalThis as Record<symbol, unknown>;
  const existing = shared[BROWSER_KEY] as Partial<EasyBrowserChannel> | undefined;
  if (
    existing &&
    Array.isArray(existing.snapshot) &&
    existing.sources instanceof Map &&
    existing.listeners instanceof Set
  ) {
    return existing as EasyBrowserChannel;
  }
  const channel: EasyBrowserChannel = { snapshot: [], sources: new Map(), listeners: new Set() };
  shared[BROWSER_KEY] = channel;
  return channel;
}

function isUsable(entry: unknown): entry is EasyBrowserEntry {
  const candidate = entry as Partial<EasyBrowserEntry> | null | undefined;
  const site: unknown = candidate?.Site;
  return (
    typeof candidate?.hostId === "string" &&
    // A component is a function, or an object once wrapped by `memo`.
    (typeof site === "function" || (typeof site === "object" && site !== null))
  );
}

/**
 * Easy Browser on this very host, or null. Never another host: `localhost` is a different machine on
 * each. While the plugin reloads, two entries can share a host: the last one is the new copy.
 */
export function getEasyBrowser(hostId: string | null | undefined): EasyBrowserEntry | null {
  if (!hostId) return null;
  const { snapshot } = getChannel();
  for (let i = snapshot.length - 1; i >= 0; i--) {
    const entry: unknown = snapshot[i];
    if (isUsable(entry) && entry.hostId === hostId) return entry;
  }
  return null;
}

/** Runs `listener` when Easy Browser starts, stops, or reloads on any host. */
export function subscribeEasyBrowser(listener: () => void): () => void {
  const { listeners } = getChannel();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
