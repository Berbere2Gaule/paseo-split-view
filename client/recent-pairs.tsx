import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, useWorkspace } from "@getpaseo/plugin/client";
import { Icon, Modal, ProviderIcon } from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { ACTION_HIT_SLOP } from "./divider";
import { useSplitTranslation } from "./i18n";
import {
  formatConversationLabels,
  isHostOffline,
  selectSlotAgent,
  selectWorkspaceDisplay,
  useAgentRefPair,
  useHostInfo,
} from "./status";
import { isPairPinned, targetHostId, type RecentPair } from "./store";

type Theme = PluginHostProps["theme"];

const hasProviderIcon = typeof ProviderIcon === "function";
const hasModal = typeof Modal === "function";
export const canOpenPairsModal = hasModal;

const PairRow = memo(function PairRow({
  pair,
  pinned,
  fallbackHostId,
  theme,
  onOpen,
  onTogglePin,
}: {
  pair: RecentPair;
  pinned: boolean;
  fallbackHostId: string;
  theme: Theme;
  onOpen(pair: RecentPair): void;
  onTogglePin?(pair: RecentPair): void;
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
  const handlePinPress = useCallback(() => onTogglePin?.(pair), [onTogglePin, pair]);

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

  const pinLabel = pinned ? t("picker.unpinPairLabel") : t("picker.pinPairLabel");

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingLeft: 10,
        paddingRight: onTogglePin ? 6 : 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("picker.reopenPairLabel", { left: leftTitle, right: rightTitle })}
        onPress={handlePress}
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingVertical: 2,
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
      {onTogglePin ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pinLabel}
          {...({ title: pinLabel } as object)}
          hitSlop={ACTION_HIT_SLOP}
          onPress={handlePinPress}
          style={{ padding: 4, borderRadius: 6 }}
        >
          <Icon
            name={pinned ? "PinOff" : "Pin"}
            size={13}
            color={pinned ? theme.colors.accent : theme.colors.foregroundMuted}
          />
        </Pressable>
      ) : null}
    </View>
  );
});

/** Quick-reopen strip for pinned pairs and the most recent pairs, shown when the split view is empty. */
export const RecentPairsBar = memo(function RecentPairsBar({
  pairs,
  pinnedPairs = [],
  fallbackHostId,
  compact,
  inModal = false,
  theme,
  onOpenPair,
  onTogglePin,
}: {
  pairs: readonly RecentPair[];
  pinnedPairs?: readonly RecentPair[];
  fallbackHostId: string;
  compact: boolean;
  inModal?: boolean;
  theme: Theme;
  onOpenPair(pair: RecentPair): void;
  onTogglePin?(pair: RecentPair): void;
}) {
  const { t } = useSplitTranslation();
  const unpinnedRecent = useMemo(
    () =>
      pairs.filter((pair) => !isPairPinned(pinnedPairs, pair.left, pair.right, fallbackHostId)),
    [pairs, pinnedPairs, fallbackHostId],
  );

  const styles = useMemo(
    () => ({
      wrap: {
        marginHorizontal: inModal ? 0 : compact ? 8 : 12,
        marginTop: inModal ? 0 : 8,
        marginBottom: inModal ? 0 : 2,
        gap: 10,
      },
      section: {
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
    [theme, compact, inModal],
  );

  if (pinnedPairs.length === 0 && unpinnedRecent.length === 0) return null;

  return (
    <View style={styles.wrap}>
      {pinnedPairs.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.header}>
            <Icon name="Pin" size={13} color={theme.colors.accent} />
            <Text style={styles.label} numberOfLines={1}>
              {t("picker.pinnedPairs")}
            </Text>
          </View>
          {pinnedPairs.map((pair) => (
            <PairRow
              key={`pin:${pair.left.hostId ?? ""}:${pair.left.agentId}|${pair.right.hostId ?? ""}:${pair.right.agentId}`}
              pair={pair}
              pinned
              fallbackHostId={fallbackHostId}
              theme={theme}
              onOpen={onOpenPair}
              onTogglePin={onTogglePin}
            />
          ))}
        </View>
      ) : null}
      {unpinnedRecent.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.header}>
            <Icon name="History" size={13} color={theme.colors.foregroundMuted} />
            <Text style={styles.label} numberOfLines={1}>
              {t("picker.recentPairs")}
            </Text>
          </View>
          {unpinnedRecent.map((pair) => (
            <PairRow
              key={`recent:${pair.left.hostId ?? ""}:${pair.left.agentId}|${pair.right.hostId ?? ""}:${pair.right.agentId}`}
              pair={pair}
              pinned={false}
              fallbackHostId={fallbackHostId}
              theme={theme}
              onOpen={onOpenPair}
              onTogglePin={onTogglePin}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
});

/** Modal allowing users to jump straight to any pinned or recent pair without closing open chats. */
export const PairsModal = memo(function PairsModal({
  open,
  onOpenChange,
  recentPairs,
  pinnedPairs,
  fallbackHostId,
  compact,
  theme,
  onOpenPair,
  onTogglePin,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  recentPairs: readonly RecentPair[];
  pinnedPairs: readonly RecentPair[];
  fallbackHostId: string;
  compact: boolean;
  theme: Theme;
  onOpenPair(pair: RecentPair): void;
  onTogglePin(pair: RecentPair): void;
}) {
  const { t } = useSplitTranslation();
  const handleSelect = useCallback(
    (pair: RecentPair) => {
      onOpenPair(pair);
      onOpenChange(false);
    },
    [onOpenPair, onOpenChange],
  );
  if (!hasModal || !open) return null;
  const empty = pinnedPairs.length === 0 && recentPairs.length === 0;
  return (
    <Modal
      open
      onOpenChange={onOpenChange}
      title={t("pairsModal.title")}
      icon={<Icon name="Bookmark" size={16} color={theme.colors.foreground} />}
    >
      <Modal.Content>
        {empty ? (
          <Text
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: theme.fontSize?.sm ?? 13,
            }}
          >
            {t("pairsModal.empty")}
          </Text>
        ) : (
          <RecentPairsBar
            pairs={recentPairs}
            pinnedPairs={pinnedPairs}
            fallbackHostId={fallbackHostId}
            compact={compact}
            inModal
            theme={theme}
            onOpenPair={handleSelect}
            onTogglePin={onTogglePin}
          />
        )}
      </Modal.Content>
    </Modal>
  );
});
