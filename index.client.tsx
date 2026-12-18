import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginClientContext, PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { useWorkspaces } from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useMemo } from "react";
import { Platform, View } from "react-native";
import { focusedTarget, registerHeaderButtons } from "./client/header-buttons";
import { messages, useSplitTranslation } from "./client/i18n";
import { ConversationPanel, openBeside, SIDE_PANEL_ID, sidePanelIdentity, sidePanelParams } from "./client/side-panel";
import { SCOPE, SCREEN_ID, SplitScreen } from "./client/split-screen";
import { useAgentByTarget } from "./client/status";
import {
  getSlots,
  LayoutPersistence,
  placeAgent,
  requestSplitIntent,
  resetStore,
  targetHostId,
  useSplitSlots,
  type AgentTarget,
  type Side,
} from "./client/store";

const supportsNativeSplits = Platform.OS === "web";
const selectRequiresAttention = (agent: PluginAgentSnapshot) => agent.requiresAttention;

export default function contribute(client: PluginClientContext) {
  const cleanups: Array<() => void> = [];

  const send = (target: AgentTarget, side: Side) => {
    placeAgent(target, side);
    requestSplitIntent(side, false);
    client.openScreen({ screenId: SCREEN_ID });
  };
  const openSplit = () => {
    client.openScreen({ screenId: SCREEN_ID });
  };
  const pickFor = (side: Side) => {
    requestSplitIntent(side, true);
    client.openScreen({ screenId: SCREEN_ID });
  };
  const openBesideInSplit = (target: AgentTarget | null) => {
    if (target) {
      placeAgent(target, "left");
      requestSplitIntent("right", true);
      client.openScreen({ screenId: SCREEN_ID });
    } else {
      const slots = getSlots();
      const pickSide: Side = slots.left ? "right" : "left";
      requestSplitIntent(pickSide, true);
      client.openScreen({ screenId: SCREEN_ID });
    }
  };

  cleanups.push(
    client.addScreen({
      id: SCREEN_ID,
      title: messages.message("common.splitView"),
      Component: SplitScreen,
    }),
  );

  // Desktop/web supports native workspace pane splits; on touch devices splits collapse into tabs,
  // so we keep Paseo's native "+" tab menu uncluttered and route "beside" to the Split Screen.
  if (supportsNativeSplits) {
    cleanups.push(
      client.addWorkspacePanel({
        id: SIDE_PANEL_ID,
        title: messages.message("actions.panelTitle"),
        icon: "MessagesSquare",
        params: sidePanelParams,
        identity: sidePanelIdentity,
        Component: ConversationPanel,
      }),
    );
  }

  // Send the conversation on screen to one side of the split view.
  for (const side of ["left", "right"] as const) {
    const id = `send.${side}`;
    cleanups.push(
      client.addAction({
        id,
        title: messages.message(side === "left" ? "actions.sendLeft" : "actions.sendRight"),
        icon: side === "left" ? "PanelLeft" : "PanelRight",
        context: "agent",
        run({ agent }) {
          send({ agentId: agent.id, hostId: agent.hostId }, side);
        },
      }),
      // Not Mod+Shift+Arrow: Paseo uses it for pane focus (macOS) and text fields use it to select.
      client.addKeybinding({
        action: id,
        combo: side === "left" ? "Mod+Alt+ArrowLeft" : "Mod+Alt+ArrowRight",
      }),
      client.addCommandCenterItem({
        id: `cc-send-${side}`,
        action: id,
        keywords: ["split", "side by side", "scinder", "côte à côte"],
      }),
    );
  }

  cleanups.push(
    client.addAction({
      id: "open",
      title: messages.message("actions.open"),
      icon: "Columns2",
      context: "global",
      run: openSplit,
    }),
    // Not Mod+Shift+V: that is "paste as plain text" in the composer and paste in terminals.
    client.addKeybinding({ action: "open", combo: "Mod+Shift+S" }),
    client.addCommandCenterItem({
      id: "cc-open",
      action: "open",
      keywords: ["split", "side by side", "scinder", "côte à côte"],
    }),

    client.addAction({
      id: "beside",
      title: messages.message("actions.beside"),
      icon: "PanelRightOpen",
      context: "workspace",
      run({ workspace, workspaceLayout }) {
        if (supportsNativeSplits) {
          openBeside(workspaceLayout);
        } else {
          openBesideInSplit(focusedTarget(client, workspace.id, workspace.hostId));
        }
      },
    }),
    client.addKeybinding({ action: "beside", combo: "Mod+Shift+O" }),
    client.addCommandCenterItem({
      id: "cc-beside",
      action: "beside",
      keywords: ["split", "side by side", "pane", "scinder", "côte à côte"],
    }),

    // Handled by the split view while it is on screen.
    client.addAction({
      id: "swap",
      title: messages.message("actions.swap"),
      icon: "ArrowLeftRight",
      context: "global",
    }),
    client.addKeybinding({ action: "swap", combo: "Mod+Shift+X", when: { scope: SCOPE } }),
    client.addCommandCenterItem({
      id: "cc-swap",
      action: "swap",
      keywords: ["split", "swap", "échanger", "inverser"],
    }),
    client.addAction({
      id: "reset-width",
      title: messages.message("actions.resetWidth"),
      icon: "Columns2",
      context: "global",
    }),
    client.addKeybinding({ action: "reset-width", combo: "Mod+Shift+0", when: { scope: SCOPE } }),
    client.addAction({
      id: "toggle-orientation",
      title: messages.message("actions.toggleOrientation"),
      icon: "Rows2",
      context: "global",
    }),
    client.addKeybinding({
      action: "toggle-orientation",
      combo: "Mod+Shift+L",
      when: { scope: SCOPE },
    }),
    client.addCommandCenterItem({
      id: "cc-toggle-orientation",
      action: "toggle-orientation",
      keywords: ["split", "stack", "vertical", "horizontal", "empiler"],
    }),
  );

  const headerButtons = registerHeaderButtons(client, { send, pickFor, openBesideInSplit });
  cleanups.push(headerButtons.dispose);

  function SplitItem({ currentScreen, openScreen, theme, host }: PluginSidebarItemProps) {
    const { t } = useSplitTranslation();
    const hostQuery = useMemo(() => ({ hosts: [host.id] }), [host.id]);
    const workspaces = useWorkspaces(hostQuery);
    useEffect(() => {
      headerButtons.sync(workspaces, host.id);
    }, [workspaces, host.id]);

    const { left, right } = useSplitSlots();
    const leftNeedsYou =
      useAgentByTarget(
        left ? targetHostId(left, host.id) : null,
        left?.agentId ?? null,
        selectRequiresAttention,
      ) ?? false;
    const rightNeedsYou =
      useAgentByTarget(
        right ? targetHostId(right, host.id) : null,
        right?.agentId ?? null,
        selectRequiresAttention,
      ) ?? false;
    const active = currentScreen?.screenId === SCREEN_ID;

    const open = useCallback(() => openScreen({ screenId: SCREEN_ID }), [openScreen]);
    return (
      <>
        <LayoutPersistence />
        <SidebarRow
          icon="Columns2"
          active={active}
          onPress={open}
          trailing={
            !active && (leftNeedsYou || rightNeedsYou) ? (
              <View
                accessibilityLabel={t("sidebar.attentionLabel")}
                style={{ width: 8, height: 8, borderRadius: 4, marginRight: 8, backgroundColor: theme.colors.statusWarning }}
              />
            ) : null
          }
        />
      </>
    );
  }
  cleanups.push(
    client.addSidebarHeaderItem({
      id: "open",
      title: messages.message("common.splitView"),
      Component: SplitItem,
    }),
  );

  return () => {
    for (const cleanup of cleanups.reverse()) cleanup();
    resetStore();
  };
}
