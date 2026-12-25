import type {
  PluginButtonBehavior,
  PluginButtonRegistration,
  PluginClientContext,
  PluginText,
} from "@getpaseo/plugin/client";
import { Platform } from "react-native";
import { messages } from "./i18n";
import { openBeside, SIDE_PANEL_ID } from "./side-panel";
import {
  isCompactViewport,
  subscribeCompactViewport,
  type AgentTarget,
  type Placement,
} from "./store";

export interface HeaderButtonsHandlers {
  compare(target: AgentTarget): void;
  pickFor(placement: Placement): void;
}

const isWebRuntime = Platform.OS === "web";
const OWN_PANEL_IDS = new Set([
  SIDE_PANEL_ID,
  `paseo-split-view/${SIDE_PANEL_ID}`,
  `paseo-split-view-dev/${SIDE_PANEL_ID}`,
]);

/** The conversation shown by the focused tab of a workspace (native agent tab or this plugin's panel). */
export function focusedTarget(
  client: PluginClientContext,
  workspaceId: string,
  fallbackHostId?: string,
): AgentTarget | null {
  try {
    const state = client.workspaceLayout(workspaceId).get();
    const tab = state.tabs.find((candidate) => candidate.id === state.focusedTabId);
    if (!tab) return null;
    if (tab.panelId === "paseo/agent") {
      const agentId = tab.params.agentId;
      return typeof agentId === "string" && agentId ? { agentId, hostId: fallbackHostId } : null;
    }
    if (OWN_PANEL_IDS.has(tab.panelId)) {
      const agentId = tab.params.agentId;
      const hostId =
        typeof tab.params.hostId === "string" && tab.params.hostId ? tab.params.hostId : fallbackHostId;
      return typeof agentId === "string" && agentId ? { agentId, hostId } : null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Puts one "Split view" button in the header of every workspace of the host, including the ones
 * created later, and removes registrations when workspaces are archived/removed.
 */
export function registerHeaderButtons(client: PluginClientContext, handlers: HeaderButtonsHandlers) {
  const buttons = new Map<string, PluginButtonRegistration<PluginText>>();
  const hostIds = new Map<string, string>();
  let defaultHostId: string | null = null;
  let hasSyncedWorkspaces = false;
  let disposed = false;

  const removeButton = (workspaceId: string) => {
    const reg = buttons.get(workspaceId);
    if (reg) {
      reg.remove();
      buttons.delete(workspaceId);
    }
    hostIds.delete(workspaceId);
  };

  const buildBehavior = (workspaceId: string): PluginButtonBehavior<PluginText> => {
    const compare = () => {
      const target = focusedTarget(
        client,
        workspaceId,
        hostIds.get(workspaceId) ?? defaultHostId ?? undefined,
      );
      if (target) handlers.compare(target);
      else handlers.pickFor("left");
    };

    if (!isWebRuntime || isCompactViewport()) {
      return { kind: "action", onPress: compare };
    }

    return {
      kind: "menu",
      items: [
        {
          kind: "item",
          id: "compare",
          title: messages.message("menu.compareWith"),
          icon: "Columns2",
          behavior: { kind: "action", onPress: compare },
        },
        {
          kind: "item",
          id: "beside",
          title: messages.message("menu.openBeside"),
          icon: "PanelRightOpen",
          behavior: {
            kind: "action",
            onPress: () => {
              if (isCompactViewport() || !openBeside(client.workspaceLayout(workspaceId))) {
                compare();
              }
            },
          },
        },
      ],
    };
  };

  const refreshButtons = () => {
    if (disposed) return;
    for (const [workspaceId, button] of buttons.entries()) {
      button.update({ behavior: buildBehavior(workspaceId) });
    }
  };

  const ensure = (workspaceId: string, hostId?: string) => {
    if (disposed || !workspaceId) return;
    if (hostId) hostIds.set(workspaceId, hostId);
    if (buttons.has(workspaceId)) return;

    buttons.set(
      workspaceId,
      client.addHeaderButton({
        id: "split-chat",
        workspaceId,
        button: {
          title: messages.message("common.splitView"),
          icon: "Columns2",
          label: messages.message("common.splitView"),
          behavior: buildBehavior(workspaceId),
        },
      }),
    );
  };

  const unsubscribeViewport = subscribeCompactViewport(() => {
    if (!isWebRuntime) return;
    refreshButtons();
  });

  /** Keeps header buttons in sync with active workspaces, pruning archived/deleted ones. */
  const sync = (activeWorkspaces: readonly { id: string; hostId?: string }[], hostId?: string) => {
    if (disposed) return;
    if (hostId) defaultHostId = hostId;
    if (activeWorkspaces.length > 0) hasSyncedWorkspaces = true;
    const activeIds = new Set<string>();
    for (const workspace of activeWorkspaces) {
      activeIds.add(workspace.id);
      ensure(workspace.id, workspace.hostId ?? hostId);
    }
    // Avoid clearing buttons discovered by refresh() before useWorkspaces hydrates its first list.
    if (activeWorkspaces.length === 0 && !hasSyncedWorkspaces) return;
    for (const id of [...buttons.keys()]) {
      if (!activeIds.has(id)) removeButton(id);
    }
  };

  const refresh = async () => {
    try {
      const { entries } = await client.paseo.workspaces.list();
      for (const workspace of entries) ensure(workspace.id);
    } catch {
      // Not connected yet: the next update, or the sidebar, brings the workspaces.
    }
  };
  void refresh();

  let unsubscribe = () => {};
  try {
    unsubscribe = client.paseo.workspaces.subscribe((update) => {
      const record = update as {
        kind?: unknown;
        workspaceId?: unknown;
        workspace?: { id?: unknown; archivingAt?: unknown };
      };
      const id =
        typeof record.workspace?.id === "string"
          ? record.workspace.id
          : typeof record.workspaceId === "string"
            ? record.workspaceId
            : null;
      if (!id) return;
      if (record.kind === "removed" || record.workspace?.archivingAt) {
        removeButton(id);
      } else {
        ensure(id);
      }
    });
  } catch {
    // Older SDKs have no workspace events: the sidebar row keeps the list in step.
  }

  return {
    ensure,
    sync,
    dispose() {
      disposed = true;
      unsubscribe();
      unsubscribeViewport();
      for (const button of buttons.values()) button.remove();
      buttons.clear();
      hostIds.clear();
    },
  };
}
