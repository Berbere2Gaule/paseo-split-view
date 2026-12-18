import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginClientContext, PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { useWorkspaces } from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useMemo } from "react";
import { Platform, View } from "react-native";
import { registerHeaderButtons } from "./client/header-buttons";
import { messages, useSplitTranslation } from "./client/i18n";
import { PLACEMENT_UI } from "./client/placement";
import { ConversationPanel, openBeside, SIDE_PANEL_ID, sidePanelIdentity, sidePanelParams } from "./client/side-panel";
import { SCOPE, SCREEN_ID, SplitScreen } from "./client/split-screen";
import { useAgentByTarget } from "./client/status";
import {
  LayoutPersistence,
  placeAgent,
  PLACEMENTS,
  placementOrientation,
  placementSide,
  requestSplitIntent,
  resetStore,
  setOrientation,
  targetHostId,
  useSplitSlots,
  type AgentTarget,
  type Placement,
} from "./client/store";

const supportsNativeSplits = Platform.OS === "web";
const selectRequiresAttention = (agent: PluginAgentSnapshot) => agent.requiresAttention;

export default function contribute(client: PluginClientContext) {
  const cleanups: Array<() => void> = [];

  // A placement also sets the layout: top / bottom stacks the split view, left / right does not.
  const send = (target: AgentTarget, placement: Placement) => {
    const side = placementSide(placement);
    setOrientation(placementOrientation(placement));
    placeAgent(target, side);
    requestSplitIntent(side, false);
    client.openScreen({ screenId: SCREEN_ID });
  };
  const openSplit = () => {
    client.openScreen({ screenId: SCREEN_ID });
  };
  const pickFor = (placement: Placement) => {
    setOrientation(placementOrientation(placement));
    requestSplitIntent(placementSide(placement), true);
    client.openScreen({ screenId: SCREEN_ID });
  };
  cleanups.push(
    client.addScreen({
      id: SCREEN_ID,
      title: messages.message("common.splitView"),
      Component: SplitScreen,
    }),
  );

  // Desktop/web only: a conversation from any workspace or device, as a pane of this workspace,
  // beside its files and terminals. Touch devices collapse panes into tabs, and there the four
  // "send to" placements of the Split view already cover it.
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
      client.addAction({
        id: "beside",
        title: messages.message("actions.beside"),
        icon: "PanelRightOpen",
        context: "workspace",
        run({ workspaceLayout }) {
          openBeside(workspaceLayout);
        },
      }),
      client.addKeybinding({ action: "beside", combo: "Mod+Shift+O" }),
      client.addCommandCenterItem({
        id: "cc-beside",
        action: "beside",
        keywords: ["split", "pane", "beside", "scinder", "volet", "à côté"],
      }),
    );
  }

  // Send the conversation on screen to one side of the split view (ids send.left, send.right, …).
  for (const placement of PLACEMENTS) {
    const id = `send.${placement}`;
    const ui = PLACEMENT_UI[placement];
    cleanups.push(
      client.addAction({
        id,
        title: messages.message(ui.action),
        icon: ui.icon,
        context: "agent",
        run({ agent }) {
          send({ agentId: agent.id, hostId: agent.hostId }, placement);
        },
      }),
      client.addKeybinding({ action: id, combo: ui.combo }),
      client.addCommandCenterItem({
        id: `cc-send-${placement}`,
        action: id,
        keywords:
          placement === "left" || placement === "right"
            ? ["split", "side by side", "scinder", "côte à côte"]
            : ["split", "stack", "top", "bottom", "scinder", "empiler", "haut", "bas"],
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

  const headerButtons = registerHeaderButtons(client, { send, pickFor });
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
