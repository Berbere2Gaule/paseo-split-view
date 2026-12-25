import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, useWorkspace } from "@getpaseo/plugin/client";
import { Icon, Modal, ProviderIcon } from "@getpaseo/plugin/client/ui";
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
import { isPairPinned, selectInlinePairs, targetHostId, type RecentPair } from "./store";
import {
  CONTROL_SIZE,
  HINT_ICON,
  IconButton,
  LINE_ICON,
  LineIcon,
  pressable,
  RADIUS,
  textSize,
} from "./ui";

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
        gap: 4,
        padding: 4,
        borderRadius: RADIUS.box,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("picker.reopenPairLabel", { left: leftTitle, right: rightTitle })}
        onPress={handlePress}
        style={pressable(theme, {
          flex: 1,
          minWidth: 0,
          minHeight: CONTROL_SIZE,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 6,
          borderRadius: RADIUS.button,
        })}
      >
        <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 6 }}>
          {hasProviderIcon && leftAgent ? (
            <LineIcon>
              <ProviderIcon
                provider={leftAgent.provider}
                hostId={leftHostId}
                size={LINE_ICON}
                color={theme.colors.foregroundMuted}
              />
            </LineIcon>
          ) : null}
          <Text
            numberOfLines={1}
            style={{ flexShrink: 1, color: theme.colors.foreground, fontSize: textSize(theme) }}
          >
            {leftTitle}
          </Text>
        </View>
        <Icon name="Columns2" size={HINT_ICON} color={theme.colors.foregroundMuted} />
        <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 6 }}>
          {hasProviderIcon && rightAgent ? (
            <LineIcon>
              <ProviderIcon
                provider={rightAgent.provider}
                hostId={rightHostId}
                size={LINE_ICON}
                color={theme.colors.foregroundMuted}
              />
            </LineIcon>
          ) : null}
          <Text
            numberOfLines={1}
            style={{ flexShrink: 1, color: theme.colors.foreground, fontSize: textSize(theme) }}
          >
            {rightTitle}
          </Text>
        </View>
      </Pressable>
      {onTogglePin ? (
        <IconButton
          icon={pinned ? "PinOff" : "Pin"}
          title={pinLabel}
          iconSize={LINE_ICON}
          color={pinned ? theme.colors.accent : undefined}
          theme={theme}
          onPress={handlePinPress}
        />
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
  onShowAll,
}: {
  pairs: readonly RecentPair[];
  pinnedPairs?: readonly RecentPair[];
  fallbackHostId: string;
  compact: boolean;
  inModal?: boolean;
  theme: Theme;
  onOpenPair(pair: RecentPair): void;
  onTogglePin?(pair: RecentPair): void;
  onShowAll?(): void;
}) {
  const { t } = useSplitTranslation();
  const selection = useMemo(() => {
    if (inModal) {
      const unpinnedRecent = pairs.filter(
        (pair) => !isPairPinned(pinnedPairs, pair.left, pair.right, fallbackHostId),
      );
      return {
        pinned: pinnedPairs,
        recent: unpinnedRecent,
        totalCount: pinnedPairs.length + unpinnedRecent.length,
        overflowCount: 0,
      };
    }
    return selectInlinePairs(pinnedPairs, pairs, fallbackHostId);
  }, [inModal, pairs, pinnedPairs, fallbackHostId]);

  const styles = useMemo(
    () => ({
      wrap: {
        marginHorizontal: 0,
        marginTop: 0,
        marginBottom: inModal ? 0 : 10,
        gap: 10,
      },
      section: {
        gap: 6,
      },
      header: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: 2,
      },
      label: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        flex: 1,
        minWidth: 0,
      },
      showAllBtn: {
        alignSelf: "flex-start" as const,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        minHeight: 28,
        paddingHorizontal: 11,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      showAllText: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
      },
    }),
    [theme, compact, inModal],
  );

  if (selection.pinned.length === 0 && selection.recent.length === 0) return null;

  return (
    <View style={styles.wrap}>
      {selection.pinned.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.header}>
            <Icon name="Pin" size={LINE_ICON} color={theme.colors.accent} />
            <Text style={styles.label} numberOfLines={1}>
              {t("picker.pinnedPairs")}
            </Text>
          </View>
          {selection.pinned.map((pair) => (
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
      {selection.recent.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.header}>
            <Icon name="History" size={LINE_ICON} color={theme.colors.foregroundMuted} />
            <Text style={styles.label} numberOfLines={1}>
              {t("picker.recentPairs")}
            </Text>
          </View>
          {selection.recent.map((pair) => (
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
      {!inModal && selection.overflowCount > 0 && onShowAll ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          style={pressable(theme, styles.showAllBtn)}
          onPress={onShowAll}
        >
          <Icon name="Bookmark" size={LINE_ICON} color={theme.colors.foregroundMuted} />
          <Text style={styles.showAllText}>
            {t("picker.showAllPairs", { count: selection.totalCount })}
          </Text>
        </Pressable>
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
              fontSize: textSize(theme),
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
