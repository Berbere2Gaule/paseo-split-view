import type { PluginAgentSnapshot, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { AgentRef, PluginHostProps, PluginHostSummary } from "@getpaseo/plugin/client";
import { useAgent, useAgents, useHosts } from "@getpaseo/plugin/client";
import { useEffect, useMemo, useState } from "react";
import type { Translate } from "./i18n";
import type { ComposerMode, Side, SplitOrientation } from "./store";

type Theme = PluginHostProps["theme"];

export type Tone = "running" | "attention" | "error" | "idle";

type StatusFields = Pick<PluginAgentSnapshot, "status" | "requiresAttention" | "attentionReason">;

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
 * Delays the "missing conversation" fallback slightly so initial host hydration never flashes,
 * and resets immediately whenever `key` changes (even between two missing conversations).
 */
export function useMissingSettled(missing: boolean, key: string): boolean {
  const [settledKey, setSettledKey] = useState<string | null>(null);
  useEffect(() => {
    if (!missing) {
      setSettledKey(null);
      return;
    }
    setSettledKey(null);
    const timer = setTimeout(() => setSettledKey(key), 600);
    return () => clearTimeout(timer);
  }, [missing, key]);
  return missing && settledKey === key;
}

export interface HostInfo {
  readonly hosts: readonly PluginHostSummary[];
  readonly labels: ReadonlyMap<string, string>;
  readonly statuses: ReadonlyMap<string, PluginHostSummary["status"]>;
  readonly multiHost: boolean;
}

/** Configured hosts, labels and connection statuses (for host chips and offline detection). */
export function useHostInfo(): HostInfo {
  const hosts = useHosts();
  return useMemo(() => {
    const labels = new Map<string, string>();
    const statuses = new Map<string, PluginHostSummary["status"]>();
    for (const h of hosts) {
      labels.set(h.serverId, h.label || h.serverId);
      statuses.set(h.serverId, h.status);
    }
    return { hosts, labels, statuses, multiHost: hosts.length > 1 };
  }, [hosts]);
}

/** Minimal agent fields needed by picker rows and slot headers (avoids re-renders on unrelated fields). */
export function selectAgentDisplay(agent: PluginAgentSnapshot) {
  return {
    id: agent.id,
    hostId: agent.hostId,
    workspaceId: agent.workspaceId,
    workspace: agent.workspace,
    provider: agent.provider,
    title: agent.title,
    status: agent.status,
    requiresAttention: agent.requiresAttention,
    attentionReason: agent.attentionReason,
    lastActivityAt: agent.lastActivityAt,
    parentAgentId: agent.parentAgentId,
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
 * Presentation labels for a conversation, prioritizing the sidebar's workspace title so users
 * recognize sessions immediately, with project, host and agent prompt as secondary context.
 */
export function formatConversationLabels(input: {
  agent: Pick<PluginAgentSnapshot, "title"> | null | undefined;
  workspace: Pick<PluginWorkspaceSnapshot, "title" | "name" | "projectDisplayName"> | null | undefined;
  hostLabel?: string | null;
  multiHost?: boolean;
  fallbackTitle: string;
}): {
  primary: string;
  project: string | null;
  host: string | null;
  agentTitle: string | null;
} {
  const wsLabel = workspaceLabelOf(input.workspace);
  const rawAgentTitle = input.agent?.title?.trim() || null;
  const primary = wsLabel ?? rawAgentTitle ?? input.fallbackTitle;
  const rawProject = input.workspace?.projectDisplayName?.trim() || null;
  const project = rawProject && rawProject !== primary ? rawProject : null;
  const host = input.multiHost && input.hostLabel ? input.hostLabel : null;
  const agentTitle = wsLabel && rawAgentTitle && rawAgentTitle !== wsLabel ? rawAgentTitle : null;
  return { primary, project, host, agentTitle };
}

export function sideLabel(
  t: Translate,
  side: Side,
  orientation: SplitOrientation = "horizontal",
): string {
  if (orientation === "vertical") return t(side === "left" ? "common.top" : "common.bottom");
  return t(side === "left" ? "common.left" : "common.right");
}

export function sideLabelCapital(
  t: Translate,
  side: Side,
  orientation: SplitOrientation = "horizontal",
): string {
  if (orientation === "vertical") {
    return t(side === "left" ? "common.topCapital" : "common.bottomCapital");
  }
  return t(side === "left" ? "common.leftCapital" : "common.rightCapital");
}

export function composerModeIcon(mode: ComposerMode): string {
  if (mode === "watch") return "Eye";
  if (mode === "simple") return "PenLine";
  return "MessageSquare";
}

export function composerModeTooltip(t: Translate, mode: ComposerMode): string {
  if (mode === "watch") return t("slot.composerWatch");
  if (mode === "simple") return t("slot.composerSimple");
  return t("slot.composerFull");
}

export function composerModeShort(t: Translate, mode: ComposerMode): string {
  if (mode === "watch") return t("slot.composerWatchShort");
  if (mode === "simple") return t("slot.composerSimpleShort");
  return t("slot.composerFullShort");
}

export function toneOf(agent: StatusFields | null): Tone {
  if (!agent) return "idle";
  if (agent.status === "error" || agent.attentionReason === "error") return "error";
  if (agent.requiresAttention && agent.attentionReason === "permission") return "attention";
  if (agent.status === "running" || agent.status === "initializing") return "running";
  if (agent.requiresAttention) return "attention";
  return "idle";
}

export function toneColor(theme: Theme, tone: Tone): string {
  if (tone === "running") return theme.colors.accent;
  if (tone === "attention") return theme.colors.statusWarning;
  if (tone === "error") return theme.colors.statusDanger;
  return theme.colors.border;
}

export function statusText(agent: StatusFields | null, t: Translate): string | null {
  if (!agent) return null;
  if (agent.status === "error" || agent.attentionReason === "error") return t("status.error");
  if (agent.requiresAttention && agent.attentionReason === "permission") return t("status.permission");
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

/** Lowercase, without accents, for search. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
