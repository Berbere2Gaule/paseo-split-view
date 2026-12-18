import type {
  PluginButtonMenuEntry,
  PluginButtonRegistration,
  PluginClientContext,
  PluginText,
} from "@getpaseo/plugin/client";
import { Platform } from "react-native";
import { messages } from "./i18n";
import { openBeside, SIDE_PANEL_ID } from "./side-panel";
import { getOrientation, onOrientationChange, type AgentTarget, type Side } from "./store";

export interface HeaderButtonsHandlers {
  send(target: AgentTarget, side: Side): void;
  pickFor(side: Side): void;
  openBesideInSplit(target: AgentTarget | null): void;
}

const supportsNativeSplits = Platform.OS === "web";
const PLUGIN_PANEL_SUFFIX = `/${SIDE_PANEL_ID}`;

/** The conversation shown by the focused tab of a workspace (native agent tab or plugin panel). */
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
    if (tab.panelId === SIDE_PANEL_ID || tab.panelId.endsWith(PLUGIN_PANEL_SUFFIX)) {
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
  const menus = new Map<string, () => PluginButtonMenuEntry<PluginText>[]>();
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
    menus.delete(workspaceId);
    hostIds.delete(workspaceId);
  };

  const ensure = (workspaceId: string, hostId?: string) => {
    if (disposed || !workspaceId) return;
    if (hostId) hostIds.set(workspaceId, hostId);
    if (buttons.has(workspaceId)) return;
    const current = () =>
      focusedTarget(client, workspaceId, hostIds.get(workspaceId) ?? defaultHostId ?? undefined);
    const place = (side: Side) => () => {
      const target = current();
      if (target) handlers.send(target, side);
      else handlers.pickFor(side);
    };

    // The send items follow the split view's layout: left / right, or top / bottom when stacked.
    const menu = (): PluginButtonMenuEntry<PluginText>[] => {
      const stacked = getOrientation() === "vertical";
      return [
        {
          kind: "item",
          id: "beside",
          title: messages.message("menu.openBeside"),
          icon: supportsNativeSplits ? "PanelRightOpen" : "Columns2",
          behavior: {
            kind: "action",
            onPress: () => {
              if (supportsNativeSplits) openBeside(client.workspaceLayout(workspaceId));
              else handlers.openBesideInSplit(current());
            },
          },
        },
        { kind: "separator", id: "beside-divider" },
        {
          kind: "item",
          id: "left",
          title: messages.message(stacked ? "menu.sendTop" : "menu.sendLeft"),
          icon: stacked ? "PanelTop" : "PanelLeft",
          behavior: { kind: "action", onPress: place("left") },
        },
        {
          kind: "item",
          id: "right",
          title: messages.message(stacked ? "menu.sendBottom" : "menu.sendRight"),
          icon: stacked ? "PanelBottom" : "PanelRight",
          behavior: { kind: "action", onPress: place("right") },
        },
      ];
    };
    menus.set(workspaceId, menu);

    buttons.set(
      workspaceId,
      client.addHeaderButton({
        id: "split-chat",
        workspaceId,
        button: {
          title: messages.message("common.splitView"),
          icon: "Columns2",
          label: messages.message("common.splitView"),
          behavior: { kind: "menu", items: menu() },
        },
      }),
    );
  };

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

  const stopOrientation = onOrientationChange(() => {
    for (const [workspaceId, button] of buttons) {
      const menu = menus.get(workspaceId);
      if (menu) button.update({ behavior: { kind: "menu", items: menu() } });
    }
  });

  return {
    ensure,
    sync,
    dispose() {
      disposed = true;
      unsubscribe();
      stopOrientation();
      for (const button of buttons.values()) button.remove();
      buttons.clear();
      menus.clear();
      hostIds.clear();
    },
  };
}
