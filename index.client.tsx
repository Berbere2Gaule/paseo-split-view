import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginClientContext, PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { useAgent, useWorkspaces } from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Platform } from "react-native";
import { createSplitStatePublisher, publishBridge, type SplitStatePublisher } from "./client/bridge";
import { registerHeaderButtons } from "./client/header-buttons";
import { messages, useSplitTranslation } from "./client/i18n";
import { PLACEMENT_UI } from "./client/placement";
import { ConversationPanel, openBeside, SIDE_PANEL_ID, sidePanelIdentity, sidePanelParams } from "./client/side-panel";
import { SCOPE, SCREEN_ID, SplitScreen } from "./client/split-screen";
import { mostUrgentAlert, toneColor, toneOf, useAgentRefPair } from "./client/status";
import {
  focusSide,
  isCompactViewport,
  isSplitScreenActive,
  LayoutPersistence,
  PLACEMENTS,
  placementOrientation,
  placementSide,
  registerSidebarSplitActive,
  reportSidebarScreen,
  requestSecondOpinion,
  resetStore,
  sendAgent,
  setCurrentHostId,
  setOrientation,
  startCompare,
  targetHostId,
  useCompareSession,
  useSite,
  useSplitOrientation,
  useSplitSlots,
  visibleSlotsFor,
  type AgentTarget,
  type Placement,
  type Side,
} from "./client/store";
import { StatusDot } from "./client/ui";

const isWebRuntime = Platform.OS === "web";
const selectAlertTone = (agent: PluginAgentSnapshot) =>
  agent.requiresAttention || (agent.pendingPermissions?.length ?? 0) > 0 ? toneOf(agent) : "idle";
const selectWorkspaceKey = (agent: PluginAgentSnapshot) => agent.workspace.key;

export default function contribute(client: PluginClientContext) {
  const cleanups: Array<() => void> = [];

  const openSplit = () => {
    if (!isSplitScreenActive()) {
      client.openScreen({ screenId: SCREEN_ID });
    }
  };
  // A placement also sets the layout: top / bottom stacks the split view, left / right does not.
  const send = (target: AgentTarget, placement: Placement) => {
    const side = placementSide(placement);
    setOrientation(placementOrientation(placement));
    sendAgent(target, side);
    openSplit();
  };
  const compare = (target: AgentTarget) => {
    startCompare(target);
    openSplit();
  };
  const secondOpinion = (target: AgentTarget) => {
    requestSecondOpinion(target);
    openSplit();
  };
  // No placement was chosen here: keep the layout as the user left it.
  const pickFor = (side: Side) => {
    focusSide(side, true);
    openSplit();
  };
  cleanups.push(
    client.addScreen({
      id: SCREEN_ID,
      title: messages.message("common.splitView"),
      Component: SplitScreen,
    }),
  );

  // Web/desktop: keep the workspace panel registered so restored tabs always resolve, while
  // guarding invocation at runtime against narrow/mobile web viewports.
  if (isWebRuntime) {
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
          if (isCompactViewport() || !openBeside(workspaceLayout)) {
            openSplit();
          }
        },
      }),
    );
  }

  // Primary agent action: non-destructive "Compare with…" (anchors this conversation, picks the second).
  cleanups.push(
    client.addAction({
      id: "compare",
      title: messages.message("actions.compareWith"),
      icon: "Columns2",
      context: "agent",
      run({ agent }) {
        compare({ agentId: agent.id, hostId: agent.hostId });
      },
    }),
    client.addCommandCenterItem({
      id: "cc-compare",
      action: "compare",
      keywords: ["split", "compare", "side by side", "scinder", "comparer", "côte à côte"],
    }),
    // The same, from the message field.
    client.addSlashCommand({
      name: "split",
      description: messages.message("actions.compareWith"),
      argumentHint: "",
      context: "agent",
      onSubmit({ agent }) {
        compare({ agentId: agent.id, hostId: agent.hostId });
      },
    }),
    client.addAction({
      id: "second-opinion",
      title: messages.message("actions.secondOpinion"),
      icon: "Scale",
      context: "agent",
      run({ agent }) {
        secondOpinion({ agentId: agent.id, hostId: agent.hostId });
      },
    }),
    client.addCommandCenterItem({
      id: "cc-second-opinion",
      action: "second-opinion",
      keywords: ["second opinion", "fork", "review", "deuxième avis", "avis", "comparer"],
    }),
  );

  // Explicit directional placements stay registered (for header menu & customizable Settings → Shortcuts),
  // without default Ctrl+Alt+Arrow bindings (which conflict with GNOME / Intel Windows drivers) and
  // without cluttering the Command Center.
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

    // Scoped screen actions: active via keyboard shortcuts only while Split View is on screen,
    // intentionally omitted from the global Command Center so they never appear as silent no-ops.
    client.addAction({
      id: "swap",
      title: messages.message("actions.swap"),
      icon: "ArrowLeftRight",
      context: "global",
    }),
    client.addKeybinding({ action: "swap", combo: "Mod+Shift+X", when: { scope: SCOPE } }),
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
    client.addAction({
      id: "toggle-maximize",
      title: messages.message("actions.toggleMaximize"),
      icon: "Maximize2",
      context: "global",
    }),
    client.addKeybinding({
      action: "toggle-maximize",
      combo: "Mod+Shift+M",
      when: { scope: SCOPE },
    }),
    client.addAction({
      id: "toggle-readonly-left",
      title: messages.message("actions.toggleReadOnlyLeft"),
      icon: "Eye",
      context: "global",
    }),
    client.addKeybinding({
      action: "toggle-readonly-left",
      combo: "Mod+Shift+1",
      when: { scope: SCOPE },
    }),
    client.addAction({
      id: "toggle-readonly-right",
      title: messages.message("actions.toggleReadOnlyRight"),
      icon: "Eye",
      context: "global",
    }),
    client.addKeybinding({
      action: "toggle-readonly-right",
      combo: "Mod+Shift+2",
      when: { scope: SCOPE },
    }),
    client.addAction({
      id: "pick-left",
      title: messages.message("actions.pickLeft"),
      icon: "ListTree",
      context: "global",
    }),
    client.addAction({
      id: "pick-right",
      title: messages.message("actions.pickRight"),
      icon: "ListTree",
      context: "global",
    }),
    client.addAction({
      id: "focus-other",
      title: messages.message("actions.focusOther"),
      icon: "ArrowLeftRight",
      context: "global",
    }),
    client.addKeybinding({ action: "focus-other", combo: "Mod+Shift+O", when: { scope: SCOPE } }),
    client.addAction({
      id: "broadcast",
      title: messages.message("actions.broadcast"),
      icon: "Send",
      context: "global",
    }),
    client.addKeybinding({ action: "broadcast", combo: "Mod+Shift+Y", when: { scope: SCOPE } }),
    client.addAction({
      id: "undo",
      title: messages.message("actions.undo"),
      icon: "Undo2",
      context: "global",
    }),
  );

  const headerButtons = registerHeaderButtons(client, { compare, pickFor });
  cleanups.push(headerButtons.dispose);
  cleanups.push(publishBridge({ compare, send, secondOpinion }));

  function SplitItem({ currentScreen, openScreen, theme, host }: PluginSidebarItemProps) {
    const { t } = useSplitTranslation();
    const hostQuery = useMemo(() => ({ hosts: [host.id] }), [host.id]);
    const workspaces = useWorkspaces(hostQuery);
    useEffect(() => {
      headerButtons.sync(workspaces, host.id);
    }, [workspaces, host.id]);

    const slots = useSplitSlots();
    const compareSession = useCompareSession();
    const site = useSite();
    // A side showing a local site counts as empty, here and for the plugins that read this state.
    const { left, right } = useMemo(
      () => visibleSlotsFor(slots, compareSession, site),
      [slots, compareSession, site],
    );
    // The picker covers this side: the conversation stored there is not on screen.
    const pickSide = compareSession?.pickSide ?? null;
    const orientation = useSplitOrientation();
    const [leftRef, rightRef] = useAgentRefPair(
      left ? targetHostId(left, host.id) : null,
      left?.agentId ?? null,
      right ? targetHostId(right, host.id) : null,
      right?.agentId ?? null,
    );
    const leftTone = useAgent(leftRef ?? "", selectAlertTone) ?? "idle";
    const rightTone = useAgent(rightRef ?? "", selectAlertTone) ?? "idle";
    const alert = mostUrgentAlert([leftTone, rightTone]);
    const leftWorkspaceKey = useAgent(leftRef ?? "", selectWorkspaceKey) ?? null;
    const rightWorkspaceKey = useAgent(rightRef ?? "", selectWorkspaceKey) ?? null;
    const active = currentScreen?.screenId === SCREEN_ID;
    const statePublisherRef = useRef<SplitStatePublisher | null>(null);

    useEffect(() => {
      setCurrentHostId(host.id);
    }, [host.id]);

    useEffect(() => {
      if (!active) return;
      return registerSidebarSplitActive();
    }, [active]);

    useEffect(() => reportSidebarScreen(host.id, active), [host.id, active]);

    useEffect(() => {
      const publisher = createSplitStatePublisher();
      statePublisherRef.current = publisher;
      return () => {
        publisher.remove();
        if (statePublisherRef.current === publisher) statePublisherRef.current = null;
      };
    }, []);

    useEffect(() => {
      statePublisherRef.current?.update({
        active,
        orientation,
        left: left && pickSide !== "left"
          ? { agentId: left.agentId, hostId: targetHostId(left, host.id), workspaceKey: leftWorkspaceKey }
          : null,
        right: right && pickSide !== "right"
          ? {
              agentId: right.agentId,
              hostId: targetHostId(right, host.id),
              workspaceKey: rightWorkspaceKey,
            }
          : null,
      });
    }, [active, orientation, left, right, pickSide, leftWorkspaceKey, rightWorkspaceKey, host.id]);

    const open = useCallback(() => openScreen({ screenId: SCREEN_ID }), [openScreen]);
    return (
      <>
        <LayoutPersistence />
        <SidebarRow
          icon="Columns2"
          label={t("common.splitView")}
          active={active}
          onPress={open}
          trailing={
            !active && alert ? (
              <StatusDot
                accessibilityLabel={t("sidebar.attentionLabel")}
                color={toneColor(theme, alert)}
                style={{ marginRight: 8 }}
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
