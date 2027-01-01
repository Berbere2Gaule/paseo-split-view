import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { AgentRef, PluginScreenProps, WorkspaceRef } from "@getpaseo/plugin/client";
import { useAgent, useWorkspace } from "@getpaseo/plugin/client";
import { AgentChat, Icon, Modal, ProviderIcon, Shortcut } from "@getpaseo/plugin/client/ui";
import { memo, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Platform, Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import { canBroadcast } from "./broadcast-modal";
import { canForwardAnswer } from "./forward-modal";
import { useSplitTranslation } from "./i18n";
import { LinkedConversationsControl } from "./linked-conversations";
import { ConversationPicker, type PickedConversation } from "./picker";
import { canOpenPairsModal, RecentPairsBar } from "./recent-pairs";
import { canAskSecondOpinion } from "./second-opinion-modal";
import { canSwitchProvider } from "./switch-provider-modal";
import {
  formatConversationLabels,
  isHostOffline,
  mostUrgentAlert,
  openAgentInPaseo,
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
  useEasyBrowser,
  useHostInfo,
  useMissingSettled,
  workspaceLabelOf,
} from "./status";
import {
  effectiveComposerProp,
  formatSlotSubtitle,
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
import {
  ActionButton,
  CONTROL_SIZE,
  HINT_ICON,
  IconButton,
  LINE_ICON,
  LineIcon,
  PRESS_SIZE,
  pressable,
  RADIUS,
  StatusDot,
  textSize,
  titleSize,
  TOUCH,
} from "./ui";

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
  onSwitchProvider?(side: Side): void;
  onBroadcast?(): void;
  onTogglePinPair?(): void;
  onOpenPairs?(): void;
  onOpenLinked?(fromSide: Side, target: AgentTarget): void;
  onSwap?(): void;
  onClear(side: Side): void;
}

export function useSlotStyles(theme: Theme) {
  return useMemo(
    () => ({
      fill: { flex: 1, minWidth: 0, minHeight: 0 },
      tabs: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: 8,
        paddingVertical: TOUCH ? 0 : 5,
        minHeight: PRESS_SIZE,
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      tab: { flex: 1, minWidth: 0, height: PRESS_SIZE, justifyContent: "center" as const },
      tabFace: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        height: CONTROL_SIZE,
        paddingHorizontal: 10,
        borderRadius: RADIUS.box,
      },
      tabText: { flexShrink: 1, color: theme.colors.foregroundMuted, fontSize: textSize(theme) },
      tabTextActive: { flexShrink: 1, color: theme.colors.foreground, fontSize: textSize(theme) },
      header: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: 8,
        paddingVertical: TOUCH ? 1 : 4,
        borderTopWidth: 2,
        borderTopColor: "transparent",
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      headerActive: {
        borderTopColor: theme.colors.accent,
      },
      heading: {
        flex: 1,
        minWidth: 0,
        minHeight: PRESS_SIZE,
        justifyContent: "center" as const,
        paddingHorizontal: 4,
        borderRadius: RADIUS.button,
      },
      titleLine: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
      title: { flexShrink: 1, color: theme.colors.foreground, fontSize: titleSize(theme) },
      subtitleLine: { flexDirection: "row" as const, alignItems: "center" as const, gap: 4 },
      subtitle: { flexShrink: 1, color: theme.colors.foregroundMuted, fontSize: textSize(theme) },
      actions: { flexDirection: "row" as const, alignItems: "center" as const, gap: TOUCH ? 0 : 2 },
      actionSeparator: {
        width: 1,
        height: 14,
        marginHorizontal: 3,
        backgroundColor: theme.colors.border,
      },
      buttonBadge: { position: "absolute" as const, top: 4, right: 4 },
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
        fontSize: titleSize(theme),
        textAlign: "center" as const,
      },
      emptyText: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        textAlign: "center" as const,
        maxWidth: 300,
      },
    }),
    [theme],
  );
}

export type SlotStyles = ReturnType<typeof useSlotStyles>;

/**
 * Restore button shown while a pane is maximized; only subscribes to the hidden opposite pane's
 * attention state while mounted, surfacing an alert dot if it needs attention, errors, or goes offline.
 */
function RestoreButtonWithAlert({
  hiddenOtherTarget,
  besideSite,
  fallbackHostId,
  theme,
  styles,
  onPress,
}: {
  hiddenOtherTarget: AgentTarget | null;
  besideSite: boolean;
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
  const alert = otherOffline ? "error" : mostUrgentAlert([toneOf(otherAgent)]);

  return (
    <IconButton
      icon="Minimize2"
      title={t(
        besideSite ? "slot.restorePanes" : alert ? "slot.restoreWithAlert" : "slot.restore",
      )}
      theme={theme}
      onPress={onPress}
    >
      {alert ? <StatusDot color={toneColor(theme, alert)} style={styles.buttonBadge} /> : null}
    </IconButton>
  );
}

/** Watch-mode switch: hides the composer of one conversation while keeping permissions interactive. */
function WatchToggle({
  mode,
  showLabel,
  theme,
  onPress,
}: {
  mode: ComposerMode;
  showLabel: boolean;
  theme: Theme;
  onPress(): void;
}) {
  const { t } = useSplitTranslation();
  const on = mode === "watch";
  return (
    <IconButton
      icon="Eye"
      title={readOnlyToggleTitle(t, mode)}
      role="switch"
      state={{ checked: on }}
      selected={on}
      color={on ? theme.colors.accent : undefined}
      label={on && showLabel ? { text: t("slot.readOnly"), color: theme.colors.accent } : null}
      theme={theme}
      onPress={onPress}
    />
  );
}

function MenuRow({
  icon,
  iconColor,
  label,
  shortcut,
  theme,
  onPress,
}: {
  icon: string;
  iconColor?: string;
  label: string;
  /** Id of the action whose keys are shown on the right. */
  shortcut?: string;
  theme: Theme;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={pressable(theme, {
        minHeight: TOUCH ? 44 : 40,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: RADIUS.box,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      })}
      onPress={onPress}
    >
      <Icon name={icon} size={LINE_ICON} color={iconColor ?? theme.colors.foregroundMuted} />
      <Text style={{ flex: 1, color: theme.colors.foreground, fontSize: titleSize(theme) }}>
        {label}
      </Text>
      {shortcut && hasShortcut ? <Shortcut action={shortcut} /> : null}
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
  besideSite = false,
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
  /** A local site is on the other side: there is no pair to act on. */
  besideSite?: boolean;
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
  const hostOffline = isHostOffline(summary.hostStatus);
  const statusUrgent = hostOffline || summary.tone !== "idle";
  const compactPlaceHeading =
    compact && orientation === "horizontal" && !preferAgentTitle && !summary.agent?.parentAgentId;
  const heading = compactPlaceHeading ? place || summary.agentTitle || summary.title : summary.title;
  const subtitle = compactPlaceHeading
    ? [summary.status, place ? summary.agentTitle : null].filter(Boolean).join(" · ")
    : formatSlotSubtitle({
        place: summary.workspaceTitle ?? summary.project,
        host: summary.host,
        status: summary.status,
        statusFirst: statusUrgent,
        agentTitle: summary.agentTitle,
      });
  const showHostIconInHeading = Boolean(compactPlaceHeading && summary.host && summary.hostStyle);
  const showHostIconInSubtitle = Boolean(
    !compactPlaceHeading && !statusUrgent && summary.host && summary.hostStyle,
  );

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
  const showSwitchProviderAction = Boolean(
    canSwitchProvider &&
      summary.agent &&
      actions.onSwitchProvider &&
      !hostOffline &&
      !missingSettled,
  );
  const showOpenNativeAction = Boolean(navigation && summary.agent && !hostOffline);
  const conversationMenuCount =
    (showForwardAction ? 1 : 0) +
    (showSecondOpinionAction ? 1 : 0) +
    (showSwitchProviderAction ? 1 : 0) +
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

  const menuStyles = useMemo(
    () => ({
      list: { gap: 8 },
      sectionHeading: { color: theme.colors.foregroundMuted, fontSize: textSize(theme) },
      sectionSpacer: { marginTop: 6 },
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
          <StatusDot color={theme.colors.statusDanger} />
        ) : summary.tone === "idle" ? null : (
          <StatusDot color={toneColor(theme, summary.tone)} />
        )}
        {/* The title is the conversation switcher: press it to pick another conversation. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("slot.change")}: ${heading ?? ""}`}
          {...({ title: t("slot.change") } as object)}
          style={pressable(theme, styles.heading)}
          onPress={() => actions.onPick(side)}
        >
          <View style={styles.titleLine}>
            {hasProviderIcon && summary.agent ? (
              <LineIcon>
                <ProviderIcon
                  provider={summary.agent.provider}
                  hostId={summary.effectiveHostId}
                  size={LINE_ICON}
                  color={theme.colors.foregroundMuted}
                />
              </LineIcon>
            ) : null}
            {showHostIconInHeading && summary.hostStyle ? (
              <LineIcon>
                <Icon
                  name={summary.hostStyle.icon}
                  size={HINT_ICON}
                  color={hostOffline ? theme.colors.statusDanger : summary.hostStyle.color}
                />
              </LineIcon>
            ) : null}
            <Text
              style={styles.title}
              numberOfLines={1}
              ellipsizeMode={summary.agent?.parentAgentId ? "middle" : "tail"}
            >
              {heading}
            </Text>
            <LineIcon>
              <Icon name="ChevronDown" size={HINT_ICON} color={theme.colors.foregroundMuted} />
            </LineIcon>
          </View>
          {subtitle ? (
            showHostIconInSubtitle && summary.hostStyle ? (
              <View style={styles.subtitleLine}>
                <LineIcon>
                  <Icon
                    name={summary.hostStyle.icon}
                    size={HINT_ICON}
                    color={hostOffline ? theme.colors.statusDanger : summary.hostStyle.color}
                  />
                </LineIcon>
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
              onPress={() => actions.onCycleComposer(side)}
            />
          ) : null}
          {canMaximize ? (
            maximized ? (
              <RestoreButtonWithAlert
                hiddenOtherTarget={otherTarget ?? null}
                besideSite={besideSite}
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
              onPress={() => setMenuOpen(true)}
            />
          ) : showOpenNativeAction && navigation ? (
            <IconButton
              icon="SquareArrowOutUpRight"
              title={t("slot.openInPaseo")}
              theme={theme}
              onPress={() =>
                openAgentInPaseo(navigation, target.agentId, summary.effectiveHostId, fallbackHostId)
              }
            />
          ) : null}
          <IconButton
            icon="X"
            title={t("slot.clear")}
            theme={theme}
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
            <View style={menuStyles.list}>
              {showMenuSections ? (
                <Text style={menuStyles.sectionHeading}>{t("slot.menuConversationSection")}</Text>
              ) : null}
              {showForwardAction ? (
                <MenuRow
                  icon="Forward"
                  label={forwardTitle}
                  theme={theme}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onForward?.(side);
                  }}
                />
              ) : null}
              {showSecondOpinionAction ? (
                <MenuRow
                  icon="Scale"
                  label={t("secondOpinion.menuLabel")}
                  theme={theme}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onSecondOpinion?.(side);
                  }}
                />
              ) : null}
              {showSwitchProviderAction ? (
                <MenuRow
                  icon="ArrowLeftRight"
                  label={t("switchProvider.menuLabel")}
                  theme={theme}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onSwitchProvider?.(side);
                  }}
                />
              ) : null}
              {showOpenNativeAction && navigation ? (
                <MenuRow
                  icon="SquareArrowOutUpRight"
                  label={t("slot.openInPaseo")}
                  theme={theme}
                  onPress={() => {
                    setMenuOpen(false);
                    openAgentInPaseo(
                      navigation,
                      target.agentId,
                      summary.effectiveHostId,
                      fallbackHostId,
                    );
                  }}
                />
              ) : null}
              {showMenuSections ? (
                <Text style={[menuStyles.sectionHeading, menuStyles.sectionSpacer]}>
                  {t("slot.menuPairSection")}
                </Text>
              ) : null}
              {showBroadcastAction ? (
                <MenuRow
                  icon="Send"
                  label={t("broadcast.menuLabel")}
                  shortcut="broadcast"
                  theme={theme}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onBroadcast?.();
                  }}
                />
              ) : null}
              {showPinPairAction ? (
                <MenuRow
                  icon={pairPinned ? "PinOff" : "Pin"}
                  iconColor={pairPinned ? theme.colors.accent : undefined}
                  label={pairPinned ? t("slot.unpinPair") : t("slot.pinPair")}
                  theme={theme}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onTogglePinPair?.();
                  }}
                />
              ) : null}
              {showPairsAction ? (
                <MenuRow
                  icon="Bookmark"
                  iconColor={hasPinnedPairs ? theme.colors.accent : undefined}
                  label={hasPinnedPairs ? t("pairsModal.menuPinned") : t("pairsModal.menuRecent")}
                  theme={theme}
                  onPress={() => {
                    setMenuOpen(false);
                    actions.onOpenPairs?.();
                  }}
                />
              ) : null}
              {showSwapAction ? (
                <MenuRow
                  icon={orientation === "vertical" ? "ArrowUpDown" : "ArrowLeftRight"}
                  label={swapMenuLabel}
                  shortcut="swap"
                  theme={theme}
                  onPress={() => {
                    setMenuOpen(false);
                    if (maximized) actions.onToggleMaximize(side);
                    actions.onSwap?.();
                  }}
                />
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
            <ActionButton
              label={t("slot.chooseAnother")}
              theme={theme}
              onPress={() => actions.onPick(side)}
            />
          </View>
        ) : missingSettled ? (
          <View style={styles.empty}>
            <Icon name="MessageSquareOff" size={24} color={theme.colors.foregroundMuted} />
            <Text style={styles.emptyTitle}>{t("slot.missingTitle")}</Text>
            <Text style={styles.emptyText}>{t("slot.missingDetail")}</Text>
            <ActionButton
              label={t("slot.chooseAnother")}
              theme={theme}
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
              <ActionButton
                label={t("slot.openInTab")}
                theme={theme}
                onPress={() =>
                  openAgentInPaseo(
                    navigation,
                    target.agentId,
                    summary.effectiveHostId,
                    fallbackHostId,
                  )
                }
              />
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
});

const selectAgentWorkspace = (agent: PluginAgentSnapshot) => agent.workspace;

export const PickerSlot = memo(function PickerSlot({
  side,
  orientation = "horizontal",
  subtitle,
  cancellable,
  layoutToggle,
  marks,
  otherTarget,
  otherLocked = false,
  fallbackHostId,
  recentPairs,
  pinnedPairs,
  hasSavedPairs = false,
  hasPinnedPairs = false,
  onOpenPair,
  onTogglePinPair,
  onOpenPairs,
  onOpenNative,
  onOpenSite,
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
  /** "Compare with…": the conversation facing this picker stays there and cannot be picked. */
  otherLocked?: boolean;
  fallbackHostId?: string;
  recentPairs?: readonly RecentPair[];
  pinnedPairs?: readonly RecentPair[];
  hasSavedPairs?: boolean;
  hasPinnedPairs?: boolean;
  onOpenPair?(pair: RecentPair): void;
  onTogglePinPair?(pair: RecentPair): void;
  onOpenPairs?(): void;
  onOpenNative?(side: Side, knownAgentKeys: ReadonlySet<string>): void;
  /** Shows the local servers of the workspace on the other side here. */
  onOpenSite?(side: Side, workspace: WorkspaceRef): void;
  styles: SlotStyles;
  theme: Theme;
  layout: PluginScreenProps["layout"];
  onCancel(): void;
  onPick(side: Side, picked: PickedConversation): void;
}) {
  const { t } = useSplitTranslation();
  const otherHostId =
    otherTarget && fallbackHostId ? targetHostId(otherTarget, fallbackHostId) : (otherTarget?.hostId ?? null);
  const otherWorkspace = useAgentByTarget(
    otherHostId,
    otherTarget?.agentId ?? null,
    selectAgentWorkspace,
  );
  const otherWorkspaceId = otherWorkspace?.id ?? null;
  const otherPlace = useWorkspace(otherWorkspace ?? "", selectWorkspaceDisplay);
  const easyBrowser = useEasyBrowser(otherWorkspace?.hostId ?? null);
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
  const canOpenSite = Boolean(easyBrowser && otherWorkspace && onOpenSite);
  const placeLabel = workspaceLabelOf(otherPlace) ?? otherPlace?.projectDisplayName ?? null;
  const localServers = useMemo(
    () =>
      canOpenSite && otherWorkspace
        ? { place: placeLabel, onOpen: () => onOpenSite?.(side, otherWorkspace) }
        : null,
    [canOpenSite, otherWorkspace, placeLabel, onOpenSite, side],
  );
  const hasInlinePairsBar = Boolean(
    ((recentPairs && recentPairs.length > 0) || (pinnedPairs && pinnedPairs.length > 0)) &&
      onOpenPair &&
      fallbackHostId,
  );
  const toolbarOnOpenPairs =
    canOpenPairsModal && hasSavedPairs && onOpenPairs ? onOpenPairs : undefined;
  const inlinePairsHeader = useMemo(
    () =>
      hasInlinePairsBar && onOpenPair && fallbackHostId ? (
        <RecentPairsBar
          pairs={recentPairs ?? []}
          pinnedPairs={pinnedPairs ?? []}
          fallbackHostId={fallbackHostId}
          compact={layout.compact}
          theme={theme}
          onOpenPair={onOpenPair}
          onTogglePin={onTogglePinPair}
          onShowAll={toolbarOnOpenPairs}
        />
      ) : null,
    [
      hasInlinePairsBar,
      onOpenPair,
      fallbackHostId,
      recentPairs,
      pinnedPairs,
      layout.compact,
      theme,
      onTogglePinPair,
      toolbarOnOpenPairs,
    ],
  );
  return (
    <View style={styles.fill}>
      <View style={styles.header}>
        <Icon name="ListTree" size={LINE_ICON} color={theme.colors.foregroundMuted} />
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
            <IconButton icon="X" title={t("common.cancel")} theme={theme} onPress={onCancel} />
          ) : null}
          {layoutToggle ? (
            <>
              {cancellable ? <View style={styles.actionSeparator} /> : null}
              <IconButton
                icon={layoutToggle.icon}
                title={layoutToggle.title}
                theme={theme}
                onPress={layoutToggle.onPress}
              />
            </>
          ) : null}
        </View>
      </View>
      <Suspense fallback={<SlotLoading theme={theme} styles={styles} />}>
        <ConversationPicker
          theme={theme}
          layout={layout}
          marks={marks}
          disabledKey={otherLocked && otherTarget && otherHostId ? `${otherHostId}:${otherTarget.agentId}` : null}
          defaultWorkspace={defaultWorkspace}
          fromOtherPane={Boolean(defaultWorkspace)}
          currentHostId={fallbackHostId}
          listHeader={inlinePairsHeader}
          localServers={localServers}
          onOpenPairs={toolbarOnOpenPairs}
          hasPinnedPairs={hasPinnedPairs}
          onOpenNative={onOpenNative ? handleOpenNative : undefined}
          onPick={handlePick}
        />
      </Suspense>
    </View>
  );
});

/**
 * On a phone, one side at a time, with a tab for each and a stacked-view toggle. A site has no
 * stacked view there: it would leave too little room for either side.
 */
export function SideTabs({
  active,
  slots,
  leftRef,
  rightRef,
  preferAgentTitle,
  siteSide = null,
  canStack = true,
  fallbackHostId,
  theme,
  styles,
  onSelect,
  onToggleStacked,
}: {
  active: Side;
  slots: Slots;
  /** Side showing a local site, if any. */
  siteSide?: Side | null;
  canStack?: boolean;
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
          site={siteSide === side}
          fallbackHostId={fallbackHostId}
          active={active === side}
          theme={theme}
          styles={styles}
          onSelect={onSelect}
        />
      ))}
      {canStack ? (
        <IconButton icon="Rows2" title={stackTitle} theme={theme} onPress={onToggleStacked} />
      ) : null}
    </View>
  );
}

function SideTab({
  side,
  target,
  agentRef,
  preferAgentTitle,
  site,
  fallbackHostId,
  active,
  theme,
  styles,
  onSelect,
}: {
  side: Side;
  site: boolean;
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
  const label = site
    ? t("common.localServers")
    : (summary.title ?? t("slot.emptyTab", { side: sideCap }));
  const hostOffline = target !== null && isHostOffline(summary.hostStatus);

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${sideCap}: ${label}${summary.status ? `, ${summary.status}` : ""}`}
      style={styles.tab}
      onPress={() => onSelect(side)}
    >
      {(press) => (
        <View style={pressable(theme, styles.tabFace, active)(press)}>
          {hostOffline ? (
            <StatusDot color={theme.colors.statusDanger} />
          ) : summary.tone === "idle" ? null : (
            <StatusDot color={toneColor(theme, summary.tone)} />
          )}
          <Text style={active ? styles.tabTextActive : styles.tabText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
