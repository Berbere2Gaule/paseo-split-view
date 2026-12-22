import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, useWorkspace } from "@getpaseo/plugin/client";
import { Icon, ProviderIcon } from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { useSplitTranslation } from "./i18n";
import {
  formatConversationLabels,
  isHostOffline,
  selectSlotAgent,
  selectWorkspaceDisplay,
  useAgentRefPair,
  useHostInfo,
} from "./status";
import { targetHostId, type AgentTarget, type RecentPair } from "./store";

type Theme = PluginHostProps["theme"];

const hasProviderIcon = typeof ProviderIcon === "function";

const RecentPairRow = memo(function RecentPairRow({
  pair,
  fallbackHostId,
  theme,
  onOpen,
}: {
  pair: RecentPair;
  fallbackHostId: string;
  theme: Theme;
  onOpen(pair: RecentPair): void;
}) {
  const { t } = useSplitTranslation();
  const leftHostId = targetHostId(pair.left, fallbackHostId);
  const rightHostId = targetHostId(pair.right, fallbackHostId);
  const [leftRef, rightRef] = useAgentRefPair(
    leftHostId,
    pair.left.agentId,
    rightHostId,
    pair.right.agentId,
  );
  const leftAgent = useAgent(leftRef ?? "", selectSlotAgent);
  const rightAgent = useAgent(rightRef ?? "", selectSlotAgent);
  const leftWorkspace = useWorkspace(leftAgent ? leftAgent.workspace : "", selectWorkspaceDisplay);
  const rightWorkspace = useWorkspace(rightAgent ? rightAgent.workspace : "", selectWorkspaceDisplay);
  const { labels: hostLabels, statuses: hostStatuses, multiHost } = useHostInfo();

  const handlePress = useCallback(() => onOpen(pair), [onOpen, pair]);

  const leftStatus = hostStatuses.get(leftHostId) ?? null;
  const rightStatus = hostStatuses.get(rightHostId) ?? null;
  const leftOffline = isHostOffline(leftStatus);
  const rightOffline = isHostOffline(rightStatus);
  const leftMissing = !leftAgent && leftStatus === "online";
  const rightMissing = !rightAgent && rightStatus === "online";

  // Hide pairs whose conversations have both disappeared from their online hosts.
  if (leftMissing && rightMissing) return null;
  // Wait until at least one side has resolved before showing the pair.
  if (!leftAgent && !rightAgent && !leftOffline && !rightOffline) return null;

  const sameWorkspace = Boolean(
    leftAgent && rightAgent && leftAgent.workspace.key === rightAgent.workspace.key,
  );
  const leftTitle = formatConversationLabels({
    agent: leftAgent,
    workspace: leftWorkspace,
    hostLabel: hostLabels.get(leftHostId) ?? leftHostId,
    multiHost,
    preferAgentTitle: sameWorkspace,
    fallbackTitle: t("common.untitled"),
  }).primary;
  const rightTitle = formatConversationLabels({
    agent: rightAgent,
    workspace: rightWorkspace,
    hostLabel: hostLabels.get(rightHostId) ?? rightHostId,
    multiHost,
    preferAgentTitle: sameWorkspace,
    fallbackTitle: t("common.untitled"),
  }).primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("picker.reopenPairLabel", { left: leftTitle, right: rightTitle })}
      onPress={handlePress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 5 }}>
        {hasProviderIcon && leftAgent ? (
          <ProviderIcon
            provider={leftAgent.provider}
            hostId={leftHostId}
            size={12}
            color={theme.colors.foregroundMuted}
          />
        ) : null}
        <Text
          numberOfLines={1}
          style={{ flexShrink: 1, color: theme.colors.foreground, fontSize: theme.fontSize?.sm ?? 12 }}
        >
          {leftTitle}
        </Text>
      </View>
      <Icon name="Columns2" size={12} color={theme.colors.foregroundMuted} />
      <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 5 }}>
        {hasProviderIcon && rightAgent ? (
          <ProviderIcon
            provider={rightAgent.provider}
            hostId={rightHostId}
            size={12}
            color={theme.colors.foregroundMuted}
          />
        ) : null}
        <Text
          numberOfLines={1}
          style={{ flexShrink: 1, color: theme.colors.foreground, fontSize: theme.fontSize?.sm ?? 12 }}
        >
          {rightTitle}
        </Text>
      </View>
    </Pressable>
  );
});

/** Quick-reopen strip for the 2–3 most recent pairs, shown when the split view is empty. */
export const RecentPairsBar = memo(function RecentPairsBar({
  pairs,
  fallbackHostId,
  compact,
  theme,
  onOpenPair,
}: {
  pairs: readonly RecentPair[];
  fallbackHostId: string;
  compact: boolean;
  theme: Theme;
  onOpenPair(pair: RecentPair): void;
}) {
  const { t } = useSplitTranslation();
  const styles = useMemo(
    () => ({
      wrap: {
        marginHorizontal: compact ? 8 : 12,
        marginTop: 8,
        marginBottom: 2,
        gap: 6,
      },
      header: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 5,
        paddingHorizontal: 2,
      },
      label: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 12,
        flex: 1,
        minWidth: 0,
      },
    }),
    [theme, compact],
  );

  if (pairs.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Icon name="History" size={13} color={theme.colors.foregroundMuted} />
        <Text style={styles.label} numberOfLines={1}>
          {t("picker.recentPairs")}
        </Text>
      </View>
      {pairs.map((pair) => (
        <RecentPairRow
          key={`${pair.left.hostId ?? ""}:${pair.left.agentId}|${pair.right.hostId ?? ""}:${pair.right.agentId}`}
          pair={pair}
          fallbackHostId={fallbackHostId}
          theme={theme}
          onOpen={onOpenPair}
        />
      ))}
    </View>
  );
});
