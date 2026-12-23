import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { AgentRef, PluginScreenProps } from "@getpaseo/plugin/client";
import { useAgent, useWorkspace } from "@getpaseo/plugin/client";
import { AgentChat, Icon, Modal, ProviderIcon, Shortcut } from "@getpaseo/plugin/client/ui";
import { memo, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Platform, Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import { ACTION_HIT_SLOP, ACTION_ICON_SIZE } from "./divider";
import { canBroadcast } from "./broadcast-modal";
import { canForwardAnswer } from "./forward-modal";
import { useSplitTranslation } from "./i18n";
import { LinkedConversationsControl } from "./linked-conversations";
import { ConversationPicker, type PickedConversation } from "./picker";
import { canOpenPairsModal, RecentPairsBar } from "./recent-pairs";
import { canAskSecondOpinion } from "./second-opinion-modal";
import {
  formatConversationLabels,
  isHostOffline,
  pickerForText,
  readOnlyToggleTitle,
  selectAttentionFields,
  selectSlotAgent,
  selectWorkspaceDisplay,
  statusText,
  tabLabel,
  toneColor,
  toneOf,
  useAgentByTarget,
  useAgentRefPair,
  useHostInfo,
  useMissingSettled,
} from "./status";
import {
  effectiveComposerProp,
  other,
  SIDES,
  sidePlacement,
  targetHostId,
  type AgentTarget,
  type ComposerMode,
  type RecentPair,
  type Side,
  type Slots,
  type SplitOrientation,
} from "./store";

type Theme = PluginScreenProps["theme"];
type Navigation = PluginScreenProps["navigation"];

const hasAgentChat = typeof AgentChat === "function";
const hasProviderIcon = typeof ProviderIcon === "function";
const hasModal = typeof Modal === "function";
const hasShortcut = typeof Shortcut === "function";
const WIDE_HEADER_MIN_WIDTH = 500;

export interface LayoutToggleControl {
  readonly icon: string;
  readonly title: string;
  readonly onPress: () => void;
}

export interface SlotActions {
  onPick(side: Side): void;
  onCycleComposer(side: Side): void;
  onToggleMaximize(side: Side): void;
  onForward?(side: Side): void;
  onSecondOpinion?(side: Side): void;
  onBroadcast?(): void;
  onTogglePinPair?(): void;
  onOpenPairs?(): void;
  onOpenLinked?(fromSide: Side, target: AgentTarget): void;
  onSwap?(): void;
  onClear(side: Side): void;
}

export function useSlotStyles(theme: Theme, compact: boolean) {
  return useMemo(
    () => ({
      fill: { flex: 1, minWidth: 0, minHeight: 0 },
      tabs: {
        flexDirection: "row" as const,
        gap: 6,
        padding: 6,
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      tab: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
      },
      tabActive: { backgroundColor: theme.colors.surface2 },
      tabText: { flexShrink: 1, color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.sm ?? 13 },
      tabTextActive: { flexShrink: 1, color: theme.colors.foreground, fontSize: theme.fontSize?.sm ?? 13 },
      header: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderTopWidth: 2,
        borderTopColor: "transparent",
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      headerActive: {
        borderTopColor: theme.colors.accent,
      },
      heading: { flex: 1, minWidth: 0 },
      titleLine: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
      title: { flexShrink: 1, color: theme.colors.foreground, fontSize: theme.fontSize?.sm ?? 13 },
      subtitleLine: { flexDirection: "row" as const, alignItems: "center" as const, gap: 4 },
      subtitle: { flexShrink: 1, color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.sm ?? 12 },
      dot: { width: 8, height: 8, borderRadius: 4 },
      actions: { flexDirection: "row" as const, alignItems: "center" as const, gap: 2 },
      actionSeparator: {
        width: 1,
        height: 14,
        marginHorizontal: 3,
        backgroundColor: theme.colors.border,
      },
      button: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 4,
        paddingHorizontal: compact ? 6 : 4,
        paddingVertical: compact ? 8 : 4,
        borderRadius: 6,
      },
      buttonBadge: {
        position: "absolute" as const,
        top: compact ? 4 : 1,
        right: compact ? 3 : 1,
        width: 7,
        height: 7,
        borderRadius: 3.5,
      },
      toggleOn: { paddingHorizontal: compact ? 6 : 6, backgroundColor: theme.colors.surface2 },
      toggleOnText: { color: theme.colors.accent, fontSize: theme.fontSize?.sm ?? 12 },
      tabToggleButton: {
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      },
      empty: {
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 10,
        padding: 20,
      },
      emptyTitle: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.base ?? 14,
        textAlign: "center" as const,
      },
      emptyText: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 13,
        textAlign: "center" as const,
        maxWidth: 300,
      },
      primary: {
        marginTop: 4,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 8,
        backgroundColor: theme.colors.accent,
      },
      primaryText: { color: theme.colors.accentForeground, fontSize: theme.fontSize?.sm ?? 13 },
    }),
    [theme, compact],
  );
}

export type SlotStyles = ReturnType<typeof useSlotStyles>;

export function IconButton({
  icon,
  title,
  theme,
  styles,
  active,
  badgeColor,
  onPress,
}: {
  icon: string;
  title: string;
  theme: Theme;
  styles: SlotStyles;
  active?: boolean;
  badgeColor?: string;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      {...({ title } as object)}
      hitSlop={ACTION_HIT_SLOP}
      style={styles.button}
      onPress={onPress}
    >
      <Icon
        name={icon}
        size={ACTION_ICON_SIZE}
        color={active ? theme.colors.accent : theme.colors.foregroundMuted}
      />
      {badgeColor ? <View style={[styles.buttonBadge, { backgroundColor: badgeColor }]} /> : null}
    </Pressable>
  );
}

/**
 * Restore button shown while a pane is maximized; only subscribes to the hidden opposite pane's
 * attention state while mounted, surfacing an alert dot if it needs attention, errors, or goes offline.
 */
function RestoreButtonWithAlert({
  hiddenOtherTarget,
  fallbackHostId,
  theme,
  styles,
  onPress,
}: {
  hiddenOtherTarget: AgentTarget | null;
  fallbackHostId: string;
  theme: Theme;
  styles: SlotStyles;
  onPress(): void;
}) {
  const { t } = useSplitTranslation();
  const otherHostId = hiddenOtherTarget ? targetHostId(hiddenOtherTarget, fallbackHostId) : null;
  const otherAgent = useAgentByTarget(
    otherHostId,
    hiddenOtherTarget?.agentId ?? null,
    selectAttentionFields,
  );
  const { statuses } = useHostInfo();
  const otherOffline = otherHostId ? isHostOffline(statuses.get(otherHostId) ?? null) : false;
  const otherTone = toneOf(otherAgent);
  const badgeColor =
    otherOffline || otherTone === "error"
      ? theme.colors.statusDanger
      : otherTone === "attention"
        ? theme.colors.statusWarning
        : undefined;
  const title = badgeColor ? t("slot.restoreWithAlert") : t("slot.restore");

  return (
    <IconButton
      icon="Minimize2"
      title={title}
      theme={theme}
      styles={styles}
      badgeColor={badgeColor}
      onPress={onPress}
    />
  );
}

/** Watch-mode switch: hides the composer of one conversation while keeping permissions interactive. */
function WatchToggle({
  mode,
  showLabel,
  theme,
  styles,
  onPress,
}: {
  mode: ComposerMode;
  showLabel: boolean;
  theme: Theme;
  styles: SlotStyles;
  onPress(): void;
}) {
  const { t } = useSplitTranslation();
  const on = mode === "watch";
  const title = readOnlyToggleTitle(t, mode);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={title}
      {...({ title } as object)}
      hitSlop={4}
      style={[styles.button, on ? styles.toggleOn : null]}
      onPress={onPress}
    >
      <Icon name="Eye" size={15} color={on ? theme.colors.accent : theme.colors.foregroundMuted} />
      {on && showLabel ? <Text style={styles.toggleOnText}>{t("slot.readOnly")}</Text> : null}
    </Pressable>
  );
}

function PrimaryButton({ title, styles, onPress }: { title: string; styles: SlotStyles; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" style={styles.primary} onPress={onPress}>
      <Text style={styles.primaryText}>{title}</Text>
    </Pressable>
  );
}

/**
 * Holds the place of a chat that is about to mount. Deliberately blank: AgentChat shows Paseo's own
 * loading state, and a second spinner just before it read as a flicker.
 */
function SlotLoading({ styles }: { theme?: Theme; styles: SlotStyles }) {
  return <View style={styles.fill} />;
}

/** Sidebar-aligned (or agent-first for subagents / shared workspaces) summary for a conversation target. */
function useSummaryFromRef(
  agentRef: AgentRef | null,
  target: AgentTarget | null,
  fallbackHostId: string,
  preferAgentTitle = false,
) {
  const { t } = useSplitTranslation();
  const effectiveHostId = target ? targetHostId(target, fallbackHostId) : null;
  const agent = useAgent(agentRef ?? "", selectSlotAgent);
  const workspace = useWorkspace(agent ? agent.workspace : "", selectWorkspaceDisplay);
  const { labels: hostLabels, statuses: hostStatuses, styles: hostStyles, multiHost } = useHostInfo();
  const hostLabel = effectiveHostId ? (hostLabels.get(effectiveHostId) ?? effectiveHostId) : null;
  const hostStatus = effectiveHostId ? (hostStatuses.get(effectiveHostId) ?? null) : null;
  const hostStyle =
    multiHost && effectiveHostId ? (hostStyles.get(effectiveHostId) ?? null) : null;
  const labels = formatConversationLabels({
    agent,
    workspace,
    hostLabel,
    multiHost,
    preferAgentTitle,
    fallbackTitle: t("common.conversation"),
  });
  return {
    agent,
    effectiveHostId: effectiveHostId ?? fallbackHostId,
    hostLabel: hostLabel ?? fallbackHostId,
    hostStatus,
    hostStyle,
    title: target ? labels.primary : null,
    project: labels.project,
    workspaceTitle: labels.workspaceTitle,
    host: labels.host,
    agentTitle: labels.agentTitle,
    tone: toneOf(agent),
    status: isHostOffline(hostStatus) ? t("status.offline") : statusText(agent, t),
  };
}

/** The bar above a conversation and the conversation itself. Memoized so divider drags don't re-render chats. */
export const ConversationSlot = memo(function ConversationSlot({
  side,
  target,
  agentRef,
  otherTarget,
  orientation,
  composerMode,
  hidden = false,
  preferAgentTitle = false,
  canForward = false,
  canSecondOpinion = false,
  canSwap = false,
  showSwapInMenu = false,
  pairPinned = false,
  hasSavedPairs = false,
  hasPinnedPairs = false,
  active = false,
  compact,
  maximized,
  styles,
  theme,
  fallbackHostId,
  navigation,
  actions,
}: {
  side: Side;
  target: AgentTarget;
  agentRef: AgentRef | null;
  otherTarget?: AgentTarget | null;
  orientation: SplitOrientation;
  composerMode: ComposerMode;
  hidden?: boolean;
  preferAgentTitle?: boolean;
  canForward?: boolean;
  canSecondOpinion?: boolean;
  canSwap?: boolean;
  showSwapInMenu?: boolean;
  pairPinned?: boolean;
  hasSavedPairs?: boolean;
  hasPinnedPairs?: boolean;
  active?: boolean;
  compact: boolean;
  maximized: boolean;
  styles: SlotStyles;
  theme: Theme;
  fallbackHostId: string;
  navigation: Navigation;
  actions: SlotActions;
}) {
  const { t } = useSplitTranslation();
  const summary = useSummaryFromRef(agentRef, target, fallbackHostId, preferAgentTitle);
  const [headerWidth, setHeaderWidth] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const handleHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setHeaderWidth((prev) => (prev === next ? prev : next));
  }, []);
  const wideHeader = headerWidth >= WIDE_HEADER_MIN_WIDTH;
  // On mobile/tablet, paint headers and divider on frame 1 before mounting heavy AgentChat.
  const [chatReady, setChatReady] = useState(Platform.OS === "web");
  useEffect(() => {
    if (chatReady) return;
    const frame = requestAnimationFrame(() => setChatReady(true));
    return () => cancelAnimationFrame(frame);
  }, [chatReady]);

  const place = [summary.workspaceTitle ?? summary.project, summary.host].filter(Boolean).join(" · ");
  const compactPlaceHeading =
    compact && orientation === "horizontal" && !preferAgentTitle && !summary.agent?.parentAgentId;
  const heading = compactPlaceHeading ? place || summary.agentTitle || summary.title : summary.title;
  const subtitle = compactPlaceHeading
    ? [summary.status, place ? summary.agentTitle : null].filter(Boolean).join(" · ")
    : [
        summary.workspaceTitle ?? summary.project,
        summary.host,
        summary.status,
        summary.agentTitle,
      ]
        .filter(Boolean)
        .join(" · ");
  const showHostIconInHeading = Boolean(compactPlaceHeading && summary.host && summary.hostStyle);
  const showHostIconInSubtitle = Boolean(!compactPlaceHeading && summary.host && summary.hostStyle);

  const hostOffline = isHostOffline(summary.hostStatus);
  const missingSettled = useMissingSettled(
    !summary.agent && summary.hostStatus === "online",
    `${summary.effectiveHostId}:${target.agentId}`,
    summary.effectiveHostId,
  );
  const canMaximize = !compact;
  const forwardTitle = useMemo(() => {
    const dest = sidePlacement(other(side), orientation);
    const key = {
      left: "forward.toLeft",
      right: "forward.toRight",
      top: "forward.toTop",
      bottom: "forward.toBottom",
    } as const;
    return t(key[dest]);
  }, [side, orientation, t]);

  const showForwardAction = Boolean(
    canForward && canForwardAnswer && otherTarget && actions.onForward && !hostOffline && !missingSettled,
  );
  const showBroadcastAction = Boolean(
    canForward && canBroadcast && otherTarget && actions.onBroadcast && !hostOffline && !missingSettled,
  );
  const showPinPairAction = Boolean(canForward && otherTarget && actions.onTogglePinPair);
  const showPairsAction = Boolean(canOpenPairsModal && hasSavedPairs && actions.onOpenPairs);
  const showSwapAction = Boolean(canSwap && actions.onSwap && (maximized || showSwapInMenu));
  const showSecondOpinionAction = Boolean(
    canSecondOpinion &&
      canAskSecondOpinion &&
      summary.agent &&
      actions.onSecondOpinion &&
      !hostOffline &&
      !missingSettled,
  );
  const showOpenNativeAction = Boolean(navigation && summary.agent && !hostOffline);
  const conversationMenuCount =
    (showForwardAction ? 1 : 0) +
    (showSecondOpinionAction ? 1 : 0) +
    (showOpenNativeAction ? 1 : 0);
  const pairMenuCount =
    (showBroadcastAction ? 1 : 0) +
    (showPinPairAction ? 1 : 0) +
    (showPairsAction ? 1 : 0) +
    (showSwapAction ? 1 : 0);
  const menuActionCount = conversationMenuCount + pairMenuCount;
  const showMenuSections = conversationMenuCount > 0 && pairMenuCount > 0;
  const swapMenuLabel = maximized
    ? t("slot.swapAndRestore")
    : t(orientation === "vertical" ? "slot.swapVertical" : "slot.swap");

  const menuRowStyle = useMemo(
    () => ({
      row: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 11,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      list: { gap: 8 },
      sectionHeading: {
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
        paddingHorizontal: 2,
      },
      sectionSpacer: { marginTop: 6 },
      label: {
        flex: 1,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
      },
    }),
    [theme],
  );

  return (
    <View style={styles.fill}>
      <View
        style={[styles.header, active ? styles.headerActive : null]}
        onLayout={handleHeaderLayout}
      >
        {hostOffline ? (
          <View style={[styles.dot, { backgroundColor: theme.colors.statusDanger }]} />
        ) : summary.tone === "idle" ? null : (
          <View style={[styles.dot, { backgroundColor: toneColor(theme, summary.tone) }]} />
        )}
        {/* The title is the conversation switcher: press it to pick another conversation. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("slot.change")}: ${heading ?? ""}`}
          {...({ title: t("slot.change") } as object)}
          style={styles.heading}
          onPress={() => actions.onPick(side)}
        >
          <View style={styles.titleLine}>
            {hasProviderIcon && summary.agent ? (
              <ProviderIcon
                provider={summary.agent.provider}
                hostId={summary.effectiveHostId}
                size={13}
                color={theme.colors.foregroundMuted}
              />
            ) : null}
            {showHostIconInHeading && summary.hostStyle ? (
              <Icon
                name={summary.hostStyle.icon}
                size={12}
                color={hostOffline ? theme.colors.statusDanger : summary.hostStyle.color}
              />
            ) : null}
            <Text
              style={styles.title}
              numberOfLines={1}
              ellipsizeMode={summary.agent?.parentAgentId ? "middle" : "tail"}
            >
              {heading}
            </Text>
            <Icon name="ChevronDown" size={13} color={theme.colors.foregroundMuted} />
          </View>
          {subtitle ? (
            showHostIconInSubtitle && summary.hostStyle ? (
              <View style={styles.subtitleLine}>
                <Icon
                  name={summary.hostStyle.icon}
                  size={11}
                  color={hostOffline ? theme.colors.statusDanger : summary.hostStyle.color}
                />
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              </View>
            ) : (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )
          ) : null}
        </Pressable>
        <View style={styles.actions}>
          {/* Linked parent / subagents & passive background work micro-badge (hidden when 0). */}
          {summary.agent && !hostOffline && !missingSettled && actions.onOpenLinked ? (
            <LinkedConversationsControl
              agentRef={summary.agent.ref}
              parentAgentRef={summary.agent.parentAgent}
              backgroundWorkCount={summary.agent.backgroundWorkCount}
              side={side}
              otherTarget={otherTarget}
              orientation={orientation}
              fallbackHostId={fallbackHostId}
              compact={compact}
              theme={theme}
              onOpenOpposite={actions.onOpenLinked}
            />
          ) : null}
          {/* Watch mode: hides the composer while keeping permissions interactive. */}
          {hasAgentChat && !hostOffline && !missingSettled ? (
            <WatchToggle
              mode={composerMode}
              showLabel={wideHeader}
              theme={theme}
              styles={styles}
              onPress={() => actions.onCycleComposer(side)}
            />
          ) : null}
          {canMaximize ? (
            maximized ? (
              <RestoreButtonWithAlert
                hiddenOtherTarget={otherTarget ?? null}
                fallbackHostId={fallbackHostId}
                theme={theme}
                styles={styles}
                onPress={() => actions.onToggleMaximize(side)}
              />
            ) : (
              <IconButton
                icon="Maximize2"
                title={t("slot.maximize")}
                theme={theme}
                styles={styles}
                onPress={() => actions.onToggleMaximize(side)}
              />
            )
          ) : null}
          {/* Secondary actions: show ⋯ only when 2+ actions apply; otherwise surface Open directly. */}
          {hasModal && menuActionCount >= 2 ? (
            <IconButton
              icon="MoreHorizontal"
              title={t("slot.moreActions")}
              theme={theme}
              styles={styles}
              onPress={() => setMenuOpen(true)}
            />
          ) : showOpenNativeAction && navigation ? (
            <IconButton
              icon="SquareArrowOutUpRight"
              title={t("slot.openInPaseo")}
              theme={theme}
              styles={styles}
              onPress={() =>
                navigation.openAgent({
                  agentId: target.agentId,
                  serverId: summary.effectiveHostId,
                })
              }
            />
          ) : null}
          <IconButton
            icon="X"
            title={t("slot.clear")}
            theme={theme}
            styles={styles}
            onPress={() => actions.onClear(side)}
          />
        </View>
      </View>
      {hasModal && menuOpen && menuActionCount >= 2 ? (
        <Modal
          open
          onOpenChange={setMenuOpen}
          title={heading || t("slot.moreActions")}
          icon={<Icon name="MoreHorizontal" size={16} color={theme.colors.foreground} />}
        >
          <Modal.Content>
            <View style={menuRowStyle.list}>
              {showMenuSections ? (
                <Text style={menuRowStyle.sectionHeading}>
                  {t("slot.menuConversationSection")}
                </Text>
              ) : null}
              {showForwardAction ? (
                <Pressable
                  accessibilityRole="button"
                  style={menuRowStyle.row}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onForward?.(side);
                  }}
                >
                  <Icon name="Forward" size={ACTION_ICON_SIZE} color={theme.colors.foregroundMuted} />
                  <Text style={menuRowStyle.label}>{forwardTitle}</Text>
                </Pressable>
              ) : null}
              {showSecondOpinionAction ? (
                <Pressable
                  accessibilityRole="button"
                  style={menuRowStyle.row}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onSecondOpinion?.(side);
                  }}
                >
                  <Icon name="Scale" size={ACTION_ICON_SIZE} color={theme.colors.foregroundMuted} />
                  <Text style={menuRowStyle.label}>{t("secondOpinion.menuLabel")}</Text>
                </Pressable>
              ) : null}
              {showOpenNativeAction && navigation ? (
                <Pressable
                  accessibilityRole="button"
                  style={menuRowStyle.row}
                  onPress={() => {
                    setMenuOpen(false);
                    navigation.openAgent({
                      agentId: target.agentId,
                      serverId: summary.effectiveHostId,
                    });
                  }}
                >
                  <Icon
                    name="SquareArrowOutUpRight"
                    size={ACTION_ICON_SIZE}
                    color={theme.colors.foregroundMuted}
                  />
                  <Text style={menuRowStyle.label}>{t("slot.openInPaseo")}</Text>
                </Pressable>
              ) : null}
              {showMenuSections ? (
                <Text style={[menuRowStyle.sectionHeading, menuRowStyle.sectionSpacer]}>
                  {t("slot.menuPairSection")}
                </Text>
              ) : null}
              {showBroadcastAction ? (
                <Pressable
                  accessibilityRole="button"
                  style={menuRowStyle.row}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onBroadcast?.();
                  }}
                >
                  <Icon name="Send" size={ACTION_ICON_SIZE} color={theme.colors.foregroundMuted} />
                  <Text style={menuRowStyle.label}>{t("broadcast.menuLabel")}</Text>
                  {hasShortcut ? <Shortcut action="broadcast" /> : null}
                </Pressable>
              ) : null}
              {showPinPairAction ? (
                <Pressable
                  accessibilityRole="button"
                  style={menuRowStyle.row}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onTogglePinPair?.();
                  }}
                >
                  <Icon
                    name={pairPinned ? "PinOff" : "Pin"}
                    size={ACTION_ICON_SIZE}
                    color={pairPinned ? theme.colors.accent : theme.colors.foregroundMuted}
                  />
                  <Text style={menuRowStyle.label}>
                    {pairPinned ? t("slot.unpinPair") : t("slot.pinPair")}
                  </Text>
                </Pressable>
              ) : null}
              {showPairsAction ? (
                <Pressable
                  accessibilityRole="button"
                  style={menuRowStyle.row}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onOpenPairs?.();
                  }}
                >
                  <Icon
                    name="Bookmark"
                    size={ACTION_ICON_SIZE}
                    color={hasPinnedPairs ? theme.colors.accent : theme.colors.foregroundMuted}
                  />
                  <Text style={menuRowStyle.label}>
                    {hasPinnedPairs ? t("pairsModal.menuPinned") : t("pairsModal.menuRecent")}
                  </Text>
                </Pressable>
              ) : null}
              {showSwapAction ? (
                <Pressable
                  accessibilityRole="button"
                  style={menuRowStyle.row}
                  onPress={() => {
                    setMenuOpen(false);
                    if (maximized) actions.onToggleMaximize(side);
                    actions.onSwap?.();
                  }}
                >
                  <Icon
                    name={orientation === "vertical" ? "ArrowUpDown" : "ArrowLeftRight"}
                    size={ACTION_ICON_SIZE}
                    color={theme.colors.foregroundMuted}
                  />
                  <Text style={menuRowStyle.label}>{swapMenuLabel}</Text>
                  {hasShortcut ? <Shortcut action="swap" /> : null}
                </Pressable>
              ) : null}
            </View>
          </Modal.Content>
        </Modal>
      ) : null}
      <View style={styles.fill}>
        {hostOffline ? (
          <View style={styles.empty}>
            <Icon name="WifiOff" size={24} color={theme.colors.foregroundMuted} />
            <Text style={styles.emptyTitle}>{t("slot.hostOfflineTitle")}</Text>
            <Text style={styles.emptyText}>
              {t("slot.hostOfflineDetail", { host: summary.hostLabel })}
            </Text>
            <PrimaryButton
              title={t("slot.chooseAnother")}
              styles={styles}
              onPress={() => actions.onPick(side)}
            />
          </View>
        ) : missingSettled ? (
          <View style={styles.empty}>
            <Icon name="MessageSquareOff" size={24} color={theme.colors.foregroundMuted} />
            <Text style={styles.emptyTitle}>{t("slot.missingTitle")}</Text>
            <Text style={styles.emptyText}>{t("slot.missingDetail")}</Text>
            <PrimaryButton
              title={t("slot.chooseAnother")}
              styles={styles}
              onPress={() => actions.onPick(side)}
            />
          </View>
        ) : hasAgentChat ? (
          <Suspense fallback={<SlotLoading theme={theme} styles={styles} />}>
            {chatReady ? (
              <AgentChat
                agentId={target.agentId}
                hostId={summary.effectiveHostId}
                composer={effectiveComposerProp(composerMode, hidden)}
              />
            ) : (
              <SlotLoading theme={theme} styles={styles} />
            )}
          </Suspense>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t("slot.unsupported")}</Text>
            {navigation ? (
              <PrimaryButton
                title={t("slot.openInTab")}
                styles={styles}
                onPress={() =>
                  navigation.openAgent({
                    agentId: target.agentId,
                    serverId: summary.effectiveHostId,
                  })
                }
              />
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
});

const selectAgentWorkspaceId = (agent: PluginAgentSnapshot) => agent.workspaceId;

export const PickerSlot = memo(function PickerSlot({
  side,
  orientation = "horizontal",
  subtitle,
  cancellable,
  layoutToggle,
  marks,
  otherTarget,
  fallbackHostId,
  recentPairs,
  pinnedPairs,
  hasSavedPairs = false,
  hasPinnedPairs = false,
  onOpenPair,
  onTogglePinPair,
  onOpenPairs,
  onOpenNative,
  styles,
  theme,
  layout,
  onCancel,
  onPick,
}: {
  side: Side;
  orientation?: SplitOrientation;
  subtitle?: string;
  cancellable: boolean;
  layoutToggle?: LayoutToggleControl | null;
  marks: Record<string, string>;
  otherTarget?: AgentTarget | null;
  fallbackHostId?: string;
  recentPairs?: readonly RecentPair[];
  pinnedPairs?: readonly RecentPair[];
  hasSavedPairs?: boolean;
  hasPinnedPairs?: boolean;
  onOpenPair?(pair: RecentPair): void;
  onTogglePinPair?(pair: RecentPair): void;
  onOpenPairs?(): void;
  onOpenNative?(side: Side, knownAgentKeys: ReadonlySet<string>): void;
  styles: SlotStyles;
  theme: Theme;
  layout: PluginScreenProps["layout"];
  onCancel(): void;
  onPick(side: Side, picked: PickedConversation): void;
}) {
  const { t } = useSplitTranslation();
  const otherHostId =
    otherTarget && fallbackHostId ? targetHostId(otherTarget, fallbackHostId) : (otherTarget?.hostId ?? null);
  const otherWorkspaceId = useAgentByTarget(
    otherHostId,
    otherTarget?.agentId ?? null,
    selectAgentWorkspaceId,
  );
  const defaultWorkspace = useMemo(
    () =>
      otherHostId && otherWorkspaceId
        ? { hostId: otherHostId, workspaceId: otherWorkspaceId }
        : null,
    [otherHostId, otherWorkspaceId],
  );
  const handlePick = useCallback(
    (picked: PickedConversation) => onPick(side, picked),
    [onPick, side],
  );
  const handleOpenNative = useCallback(
    (knownAgentKeys: ReadonlySet<string>) => onOpenNative?.(side, knownAgentKeys),
    [onOpenNative, side],
  );
  const hasInlinePairsBar = Boolean(
    ((recentPairs && recentPairs.length > 0) || (pinnedPairs && pinnedPairs.length > 0)) &&
      onOpenPair &&
      fallbackHostId,
  );
  const toolbarOnOpenPairs =
    canOpenPairsModal && hasSavedPairs && onOpenPairs && !hasInlinePairsBar
      ? onOpenPairs
      : undefined;
  return (
    <View style={styles.fill}>
      <View style={styles.header}>
        <Icon name="ListTree" size={14} color={theme.colors.foregroundMuted} />
        <View style={styles.heading}>
          <Text style={styles.title} numberOfLines={1}>
            {t("picker.title")}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle ?? pickerForText(t, side, orientation)}
          </Text>
        </View>
        <View style={styles.actions}>
          {cancellable ? (
            <IconButton icon="X" title={t("common.cancel")} theme={theme} styles={styles} onPress={onCancel} />
          ) : null}
          {layoutToggle ? (
            <>
              {cancellable ? <View style={styles.actionSeparator} /> : null}
              <IconButton
                icon={layoutToggle.icon}
                title={layoutToggle.title}
                theme={theme}
                styles={styles}
                onPress={layoutToggle.onPress}
              />
            </>
          ) : null}
        </View>
      </View>
      {hasInlinePairsBar && onOpenPair && fallbackHostId ? (
        <RecentPairsBar
          pairs={recentPairs ?? []}
          pinnedPairs={pinnedPairs ?? []}
          fallbackHostId={fallbackHostId}
          compact={layout.compact}
          theme={theme}
          onOpenPair={onOpenPair}
          onTogglePin={onTogglePinPair}
        />
      ) : null}
      <Suspense fallback={<SlotLoading theme={theme} styles={styles} />}>
        <ConversationPicker
          theme={theme}
          layout={layout}
          marks={marks}
          defaultWorkspace={defaultWorkspace}
          fromOtherPane={Boolean(defaultWorkspace)}
          currentHostId={fallbackHostId}
          onOpenPairs={toolbarOnOpenPairs}
          hasPinnedPairs={hasPinnedPairs}
          onOpenNative={onOpenNative ? handleOpenNative : undefined}
          onPick={handlePick}
        />
      </Suspense>
    </View>
  );
});

/** On a phone, one conversation at a time, with a tab for each side and a stacked-view toggle. */
export function SideTabs({
  active,
  slots,
  leftRef,
  rightRef,
  preferAgentTitle,
  fallbackHostId,
  theme,
  styles,
  onSelect,
  onToggleStacked,
}: {
  active: Side;
  slots: Slots;
  leftRef?: AgentRef | null;
  rightRef?: AgentRef | null;
  preferAgentTitle?: boolean;
  fallbackHostId: string;
  theme: Theme;
  styles: SlotStyles;
  onSelect(side: Side): void;
  onToggleStacked(): void;
}) {
  const { t } = useSplitTranslation();
  const stackTitle = t("slot.switchToStacked");
  const [resolvedLeftRef, resolvedRightRef] = useAgentRefPair(
    leftRef === undefined && slots.left ? targetHostId(slots.left, fallbackHostId) : null,
    leftRef === undefined ? slots.left?.agentId : null,
    rightRef === undefined && slots.right ? targetHostId(slots.right, fallbackHostId) : null,
    rightRef === undefined ? slots.right?.agentId : null,
  );
  const refs = {
    left: leftRef !== undefined ? leftRef : resolvedLeftRef,
    right: rightRef !== undefined ? rightRef : resolvedRightRef,
  };

  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {SIDES.map((side) => (
        <SideTab
          key={side}
          side={side}
          target={slots[side]}
          agentRef={refs[side]}
          preferAgentTitle={preferAgentTitle}
          fallbackHostId={fallbackHostId}
          active={active === side}
          theme={theme}
          styles={styles}
          onSelect={onSelect}
        />
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={stackTitle}
        {...({ title: stackTitle } as object)}
        style={styles.tabToggleButton}
        onPress={onToggleStacked}
      >
        <Icon name="Rows2" size={ACTION_ICON_SIZE} color={theme.colors.foregroundMuted} />
      </Pressable>
    </View>
  );
}

function SideTab({
  side,
  target,
  agentRef,
  preferAgentTitle,
  fallbackHostId,
  active,
  theme,
  styles,
  onSelect,
}: {
  side: Side;
  target: AgentTarget | null;
  agentRef: AgentRef | null;
  preferAgentTitle?: boolean;
  fallbackHostId: string;
  active: boolean;
  theme: Theme;
  styles: SlotStyles;
  onSelect(side: Side): void;
}) {
  const { t } = useSplitTranslation();
  const summary = useSummaryFromRef(agentRef, target, fallbackHostId, preferAgentTitle);
  const sideCap = tabLabel(t, side);
  const label = summary.title ?? t("slot.emptyTab", { side: sideCap });
  const hostOffline = target !== null && isHostOffline(summary.hostStatus);

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${sideCap}: ${label}${summary.status ? `, ${summary.status}` : ""}`}
      style={active ? [styles.tab, styles.tabActive] : styles.tab}
      onPress={() => onSelect(side)}
    >
      {hostOffline ? (
        <View style={[styles.dot, { backgroundColor: theme.colors.statusDanger }]} />
      ) : summary.tone === "idle" ? null : (
        <View style={[styles.dot, { backgroundColor: toneColor(theme, summary.tone) }]} />
      )}
      <Text style={active ? styles.tabTextActive : styles.tabText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}
