import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, useAgents, useWorkspace } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { memo, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import type { Translate } from "./i18n";
import { formatConversationLabels, selectSlotAgent, selectWorkspaceDisplay } from "./status";
import {
  isNewNativeSession,
  sidePlacement,
  targetKey,
  type AgentTarget,
  type PendingNativeSession,
  type Slots,
  type SplitOrientation,
} from "./store";

type Theme = PluginHostProps["theme"];

const newestFirst = (a: PluginAgentSnapshot, b: PluginAgentSnapshot) =>
  b.createdAt.localeCompare(a.createdAt);

/**
 * Offers the session created in Paseo's own "New workspace" screen for the pane it was meant for.
 * It only offers: another device or a schedule can start a session in the meantime.
 */
export const NewSessionBanner = memo(function NewSessionBanner({
  pending,
  slots,
  leftWorkspaceKey,
  rightWorkspaceKey,
  orientation,
  fallbackHostId,
  theme,
  t,
  onOpen,
  onDismiss,
}: {
  pending: PendingNativeSession;
  slots: Slots;
  leftWorkspaceKey?: string | null;
  rightWorkspaceKey?: string | null;
  orientation: SplitOrientation;
  fallbackHostId: string;
  theme: Theme;
  t: Translate;
  onOpen(pending: PendingNativeSession, target: AgentTarget): void;
  onDismiss(): void;
}) {
  const query = useMemo(() => {
    const shown = new Set(
      [slots.left, slots.right].flatMap((slot) => (slot ? [targetKey(slot, fallbackHostId)] : [])),
    );
    return {
      where: (agent: PluginAgentSnapshot) =>
        !shown.has(`${agent.hostId}:${agent.id}`) &&
        isNewNativeSession(
          {
            key: agent.ref.key,
            createdAt: agent.createdAt,
            status: agent.status,
            background: agent.background,
            parentAgentId: agent.parentAgentId,
          },
          pending,
          Date.now(),
        ),
      orderBy: newestFirst,
    };
  }, [pending, slots.left, slots.right, fallbackHostId]);
  const agentRef = useAgents(query)[0] ?? null;
  const agent = useAgent(agentRef ?? "", selectSlotAgent);
  const workspace = useWorkspace(agent ? agent.workspace : "", selectWorkspaceDisplay);

  const styles = useMemo(
    () => ({
      bar: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingLeft: 12,
        paddingRight: 8,
        paddingVertical: 7,
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface2,
      },
      label: {
        flex: 1,
        minWidth: 0,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
      },
      open: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: theme.colors.accent,
      },
      openText: {
        color: theme.colors.accentForeground,
        fontSize: theme.fontSize?.sm ?? 12,
      },
      dismiss: { padding: 6 },
    }),
    [theme],
  );

  if (!agentRef || !agent) return null;

  const sharesOpenWorkspace = Boolean(
    agent.workspace.key &&
      (agent.workspace.key === leftWorkspaceKey || agent.workspace.key === rightWorkspaceKey),
  );
  const { primary } = formatConversationLabels({
    agent,
    workspace,
    preferAgentTitle: sharesOpenWorkspace,
    fallbackTitle: t("common.conversation"),
  });
  const openKey = {
    left: "linked.openLeft",
    right: "linked.openRight",
    top: "linked.openTop",
    bottom: "linked.openBottom",
  } as const;

  return (
    <View style={styles.bar}>
      <Icon name="MessageSquarePlus" size={15} color={theme.colors.accent} />
      <Text style={styles.label} numberOfLines={1}>
        {t("newSession.message", { title: primary })}
      </Text>
      <Pressable
        accessibilityRole="button"
        style={styles.open}
        onPress={() => onOpen(pending, { agentId: agentRef.id, hostId: agentRef.hostId })}
      >
        <Text style={styles.openText}>
          {t(openKey[sidePlacement(pending.side, orientation)])}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
        style={styles.dismiss}
        onPress={onDismiss}
      >
        <Icon name="X" size={14} color={theme.colors.foregroundMuted} />
      </Pressable>
    </View>
  );
});
