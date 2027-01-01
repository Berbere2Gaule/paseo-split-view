import type { PluginAgentSnapshot, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { AgentRef, PluginHostProps, PluginHostSummary } from "@getpaseo/plugin/client";
import { useAgent, useAgents, useHosts } from "@getpaseo/plugin/client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  getSidebarHostStyles,
  subscribeSidebarHostStyles,
  type SidebarHostStyle,
} from "./bridge";
import { getEasyBrowser, subscribeEasyBrowser, type EasyBrowserEntry } from "./browser-bridge";
import { veil } from "../shared/veil";
import type { Translate } from "./i18n";
import {
  computeConversationLabels,
  fold,
  sidePlacement,
  type ComposerMode,
  type Side,
  type SplitOrientation,
} from "./store";

export { fold };

type Theme = PluginHostProps["theme"];

/** `reply`: the agent waits for an answer. `review`: it finished and nobody has looked yet. */
export type Tone = "running" | "reply" | "review" | "error" | "idle";
export type AlertTone = Exclude<Tone, "running" | "idle">;

type StatusFields = Pick<
  PluginAgentSnapshot,
  "status" | "requiresAttention" | "attentionReason"
> & {
  readonly hasPendingPermissions?: boolean;
  readonly pendingPermissions?: readonly unknown[];
};

function hasWaitingPermission(agent: StatusFields): boolean {
  return Boolean(
    agent.hasPendingPermissions ||
      (agent.pendingPermissions && agent.pendingPermissions.length > 0) ||
      (agent.requiresAttention && agent.attentionReason === "permission"),
  );
}

/** Opens an agent in Paseo's main UI, focusing the target host when crossing to a remote host. */
export function openAgentInPaseo(
  navigation: {
    readonly supportsFocusHost?: boolean;
    openAgent(target: { agentId: string; serverId?: string; focusHost?: boolean }): void;
  } | null | undefined,
  agentId: string,
  serverId: string | undefined,
  currentHostId?: string,
): void {
  if (!navigation) return;
  const crossHost = Boolean(serverId && currentHostId && serverId !== currentHostId);
  if (crossHost && navigation.supportsFocusHost) {
    navigation.openAgent({ agentId, serverId, focusHost: true });
    return;
  }
  navigation.openAgent({ agentId, serverId });
}

const EMPTY_AGENT_QUERY = { where: () => false };

/** Resolves a host-scoped AgentRef via Paseo's public query API (no forged internal keys). */
export function useAgentRef(
  hostId: string | null | undefined,
  agentId: string | null | undefined,
): AgentRef | null {
  const query = useMemo(
    () =>
      hostId && agentId
        ? { hosts: [hostId], where: (agent: PluginAgentSnapshot) => agent.id === agentId }
        : EMPTY_AGENT_QUERY,
    [hostId, agentId],
  );
  const matches = useAgents(query);
  return matches[0] ?? null;
}

/**
 * Resolves up to two host-scoped AgentRefs in a single `useAgents` query, avoiding duplicate full
 * scans in surfaces that track both halves of a split (sidebar, phone tabs, recent pairs).
 */
export function useAgentRefPair(
  leftHostId: string | null | undefined,
  leftAgentId: string | null | undefined,
  rightHostId: string | null | undefined,
  rightAgentId: string | null | undefined,
): readonly [AgentRef | null, AgentRef | null] {
  const query = useMemo(() => {
    const hasLeft = Boolean(leftHostId && leftAgentId);
    const hasRight = Boolean(rightHostId && rightAgentId);
    if (!hasLeft && !hasRight) return EMPTY_AGENT_QUERY;
    const hosts: string[] = [];
    if (leftHostId) hosts.push(leftHostId);
    if (rightHostId && rightHostId !== leftHostId) hosts.push(rightHostId);
    return {
      hosts,
      where: (agent: PluginAgentSnapshot) =>
        (hasLeft && agent.hostId === leftHostId && agent.id === leftAgentId) ||
        (hasRight && agent.hostId === rightHostId && agent.id === rightAgentId),
    };
  }, [leftHostId, leftAgentId, rightHostId, rightAgentId]);

  const matches = useAgents(query);
  return useMemo(() => {
    let left: AgentRef | null = null;
    let right: AgentRef | null = null;
    for (const ref of matches) {
      if (leftHostId && leftAgentId && ref.hostId === leftHostId && ref.id === leftAgentId) {
        left = ref;
      }
      if (rightHostId && rightAgentId && ref.hostId === rightHostId && ref.id === rightAgentId) {
        right = ref;
      }
    }
    return [left, right] as const;
  }, [matches, leftHostId, leftAgentId, rightHostId, rightAgentId]);
}

/** Subscribes to a selected view of an agent across hosts using Paseo's own AgentRef. */
export function useAgentByTarget<Selection>(
  hostId: string | null | undefined,
  agentId: string | null | undefined,
  selector: (agent: PluginAgentSnapshot) => Selection,
): Selection | null {
  const ref = useAgentRef(hostId, agentId);
  return useAgent(ref ?? "", selector);
}

export function isHostOffline(status: PluginHostSummary["status"] | null | undefined): boolean {
  return status === "offline" || status === "error";
}

/**
 * Delays the "missing conversation" fallback so initial host hydration never flashes.
 * Uses a longer grace window when the online host has not hydrated any agents yet (e.g. a slow VPS
 * right after reconnect), and resets immediately whenever `key` changes.
 */
export function useMissingSettled(
  missing: boolean,
  key: string,
  hostId?: string | null,
): boolean {
  const hostProbeQuery = useMemo(
    () => (missing && hostId ? { hosts: [hostId] } : EMPTY_AGENT_QUERY),
    [missing, hostId],
  );
  const hostAgents = useAgents(hostProbeQuery);
  const delayMs = hostAgents.length > 0 ? 600 : 2500;

  const [settledKey, setSettledKey] = useState<string | null>(null);
  useEffect(() => {
    if (!missing) {
      setSettledKey(null);
      return;
    }
    setSettledKey(null);
    const timer = setTimeout(() => setSettledKey(key), delayMs);
    return () => clearTimeout(timer);
  }, [missing, key, delayMs]);
  return missing && settledKey === key;
}

export type { SidebarHostStyle } from "./bridge";

/** Optional host icons/colors published by paseo-sidebar (empty map when absent). */
export function useSidebarHostStyles(): ReadonlyMap<string, SidebarHostStyle> {
  return useSyncExternalStore(
    subscribeSidebarHostStyles,
    getSidebarHostStyles,
    getSidebarHostStyles,
  );
}

/** Easy Browser on this host, or null when it is not running there. */
export function useEasyBrowser(hostId: string | null): EasyBrowserEntry | null {
  const read = () => getEasyBrowser(hostId);
  return useSyncExternalStore(subscribeEasyBrowser, read, read);
}

export interface HostInfo {
  readonly hosts: readonly PluginHostSummary[];
  readonly labels: ReadonlyMap<string, string>;
  readonly statuses: ReadonlyMap<string, PluginHostSummary["status"]>;
  readonly styles: ReadonlyMap<string, SidebarHostStyle>;
  readonly multiHost: boolean;
}

/** Configured hosts, labels, statuses, and optional sidebar styles (for badges and offline checks). */
export function useHostInfo(): HostInfo {
  const hosts = useHosts();
  const styles = useSidebarHostStyles();
  return useMemo(() => {
    const labels = new Map<string, string>();
    const statuses = new Map<string, PluginHostSummary["status"]>();
    for (const h of hosts) {
      labels.set(h.serverId, h.label || h.serverId);
      statuses.set(h.serverId, h.status);
    }
    return { hosts, labels, statuses, styles, multiHost: hosts.length > 1 };
  }, [hosts, styles]);
}

/**
 * Minimal agent fields for slot headers, tabs, and recent pairs.
 * Deliberately excludes `lastActivityAt` so streaming updates never re-render slot headers.
 */
export function selectSlotAgent(agent: PluginAgentSnapshot) {
  return {
    ref: agent.ref,
    id: agent.id,
    hostId: agent.hostId,
    workspaceId: agent.workspaceId,
    workspace: agent.workspace,
    provider: agent.provider,
    model: agent.model,
    title: agent.title,
    status: agent.status,
    requiresAttention: agent.requiresAttention,
    attentionReason: agent.attentionReason,
    hasPendingPermissions: (agent.pendingPermissions?.length ?? 0) > 0,
    parentAgent: agent.parentAgent,
    parentAgentId: agent.parentAgentId,
    backgroundWorkCount: agent.backgroundWork?.count ?? 0,
  };
}

/** Minimal agent fields needed by picker rows (includes `lastActivityAt` for relative timestamps). */
export function selectAgentDisplay(agent: PluginAgentSnapshot) {
  return {
    ref: agent.ref,
    id: agent.id,
    hostId: agent.hostId,
    workspaceId: agent.workspaceId,
    workspace: agent.workspace,
    provider: agent.provider,
    model: agent.model,
    title: agent.title,
    status: agent.status,
    requiresAttention: agent.requiresAttention,
    attentionReason: agent.attentionReason,
    hasPendingPermissions: (agent.pendingPermissions?.length ?? 0) > 0,
    lastActivityAt: agent.lastActivityAt,
    parentAgent: agent.parentAgent,
    parentAgentId: agent.parentAgentId,
    backgroundWorkCount: agent.backgroundWork?.count ?? 0,
  };
}

/** Minimal status selector for attention dots (Restore button, sidebar row). */
export function selectAttentionFields(agent: PluginAgentSnapshot) {
  return {
    status: agent.status,
    requiresAttention: agent.requiresAttention,
    attentionReason: agent.attentionReason,
    hasPendingPermissions: (agent.pendingPermissions?.length ?? 0) > 0,
  };
}

/** Minimal workspace fields needed for sidebar-aligned titles. */
export function selectWorkspaceDisplay(workspace: PluginWorkspaceSnapshot) {
  return {
    title: workspace.title,
    name: workspace.name,
    projectDisplayName: workspace.projectDisplayName,
  };
}

/** Primary session label matching Paseo's sidebar (workspace title, else workspace name). */
export function workspaceLabelOf(
  workspace: Pick<PluginWorkspaceSnapshot, "title" | "name"> | null | undefined,
): string | null {
  if (!workspace) return null;
  const title = workspace.title?.trim();
  if (title) return title;
  const name = workspace.name?.trim();
  return name || null;
}

/**
 * Presentation labels for a conversation, leading with the agent title for subagents or shared
 * workspaces and with the sidebar's workspace title otherwise.
 */
export function formatConversationLabels(input: {
  agent:
    | Pick<PluginAgentSnapshot, "title" | "parentAgentId" | "parentAgent" | "provider">
    | Pick<PluginAgentSnapshot, "title">
    | null
    | undefined;
  workspace:
    | Pick<PluginWorkspaceSnapshot, "title" | "name" | "projectDisplayName">
    | null
    | undefined;
  hostLabel?: string | null;
  multiHost?: boolean;
  preferAgentTitle?: boolean;
  fallbackTitle: string;
}) {
  return computeConversationLabels(input);
}

/** Picker subtitle for a side, as a whole sentence so each language can get its grammar right. */
export function pickerForText(t: Translate, side: Side, orientation: SplitOrientation): string {
  const key = {
    left: "picker.forLeft",
    right: "picker.forRight",
    top: "picker.forTop",
    bottom: "picker.forBottom",
  } as const;
  return t(key[sidePlacement(side, orientation)]);
}

/** Placeholder of an empty side while the other side is choosing a conversation. */
export function freeSideText(t: Translate, side: Side, orientation: SplitOrientation): string {
  const key = {
    left: "slot.freeLeft",
    right: "slot.freeRight",
    top: "slot.freeTop",
    bottom: "slot.freeBottom",
  } as const;
  return t(key[sidePlacement(side, orientation)]);
}

/** Tab label on a phone (tabs only exist side by side). */
export function tabLabel(t: Translate, side: Side): string {
  return t(side === "left" ? "common.leftCapital" : "common.rightCapital");
}

/** Tooltip of the Watch toggle: what it does now, from the current mode. */
export function readOnlyToggleTitle(t: Translate, mode: ComposerMode): string {
  return t(mode === "watch" ? "slot.readOnlyOff" : "slot.readOnlyOn");
}

export function toneOf(agent: StatusFields | null): Tone {
  if (!agent) return "idle";
  if (agent.status === "error" || agent.attentionReason === "error") return "error";
  if (hasWaitingPermission(agent)) return "reply";
  if (agent.status === "running" || agent.status === "initializing") return "running";
  if (agent.requiresAttention) return "review";
  return "idle";
}

export function toneColor(theme: Theme, tone: Tone): string {
  if (tone === "running") return theme.colors.accent;
  if (tone === "reply") return theme.colors.statusWarning;
  if (tone === "review") return theme.colors.statusSuccess;
  if (tone === "error") return theme.colors.statusDanger;
  // Lighter than the text around it, like Paseo's own dot, so the other statuses stand out.
  return veil(theme.colors.foregroundMuted, 0.6, theme.colors.foregroundMuted);
}

const ALERTS_BY_URGENCY: readonly AlertTone[] = ["error", "reply", "review"];

/** The tone to show when one dot stands for several conversations. */
export function mostUrgentAlert(tones: readonly Tone[]): AlertTone | null {
  return ALERTS_BY_URGENCY.find((alert) => tones.includes(alert)) ?? null;
}

export function statusText(agent: StatusFields | null, t: Translate): string | null {
  if (!agent) return null;
  if (agent.status === "error" || agent.attentionReason === "error") return t("status.error");
  if (hasWaitingPermission(agent)) return t("status.permission");
  if (agent.status === "initializing") return t("status.initializing");
  if (agent.status === "running") return t("status.running");
  if (agent.requiresAttention && agent.attentionReason === "finished") return t("status.finished");
  return null;
}

/** Localized relative timestamp ("just now", "5m ago", "yesterday", or short date). */
export function relativeTime(iso: string, t: Translate, locale: string, now = Date.now()): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "";
  const minutes = Math.round((now - time) / 60_000);
  if (minutes < 1) return t("time.justNow");
  if (minutes < 60) return t("time.minutesAgo", { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("time.hoursAgo", { count: hours });
  const days = Math.round(hours / 24);
  if (days === 1) return t("time.yesterday");
  if (days < 7) return t("time.daysAgo", { count: days });
  const date = new Date(time);
  try {
    return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit" }).format(date);
  } catch {
    return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
  }
}
