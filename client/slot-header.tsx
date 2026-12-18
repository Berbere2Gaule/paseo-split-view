import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { useWorkspace } from "@getpaseo/plugin/client";
import { AgentChat, Icon, ProviderIcon } from "@getpaseo/plugin/client/ui";
import { memo, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useSplitTranslation } from "./i18n";
import { ConversationPicker, type PickedConversation } from "./picker";
import {
  formatConversationLabels,
  isHostOffline,
  pickerForText,
  readOnlyToggleTitle,
  selectAgentDisplay,
  selectWorkspaceDisplay,
  statusText,
  tabLabel,
  toneColor,
  toneOf,
  useAgentByTarget,
  useHostInfo,
  useMissingSettled,
} from "./status";
import {
  composerPropFor,
  SIDES,
  targetHostId,
  type AgentTarget,
  type ComposerMode,
  type Side,
  type Slots,
  type SplitOrientation,
} from "./store";

type Theme = PluginScreenProps["theme"];
type Navigation = PluginScreenProps["navigation"];

const hasAgentChat = typeof AgentChat === "function";
const hasProviderIcon = typeof ProviderIcon === "function";

export interface LayoutToggleControl {
  readonly icon: string;
  readonly title: string;
  readonly onPress: () => void;
}

export interface SlotActions {
  onPick(side: Side): void;
  onCycleComposer(side: Side): void;
  onToggleMaximize(side: Side): void;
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
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      heading: { flex: 1, minWidth: 0 },
      titleLine: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
      title: { flexShrink: 1, color: theme.colors.foreground, fontSize: theme.fontSize?.sm ?? 13 },
      subtitle: { color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.sm ?? 12 },
      dot: { width: 8, height: 8, borderRadius: 4 },
      actions: { flexDirection: "row" as const, alignItems: "center" as const },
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
  onPress,
}: {
  icon: string;
  title: string;
  theme: Theme;
  styles: SlotStyles;
  active?: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      {...({ title } as object)}
      hitSlop={4}
      style={styles.button}
      onPress={onPress}
    >
      <Icon
        name={icon}
        size={15}
        color={active ? theme.colors.accent : theme.colors.foregroundMuted}
      />
    </Pressable>
  );
}

/** Read-only switch: hides the composer of one conversation. Labelled while it is on. */
function ReadOnlyToggle({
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

/** Sidebar-aligned summary for a conversation target, plus host online/offline status. */
function useSummary(target: AgentTarget | null, fallbackHostId: string) {
  const { t } = useSplitTranslation();
  const effectiveHostId = target ? targetHostId(target, fallbackHostId) : null;
  const agent = useAgentByTarget(effectiveHostId, target?.agentId ?? null, selectAgentDisplay);
  const workspace = useWorkspace(agent ? agent.workspace : "", selectWorkspaceDisplay);
  const { labels: hostLabels, statuses: hostStatuses, multiHost } = useHostInfo();
  const hostLabel = effectiveHostId ? (hostLabels.get(effectiveHostId) ?? effectiveHostId) : null;
  const hostStatus = effectiveHostId ? (hostStatuses.get(effectiveHostId) ?? null) : null;
  const labels = formatConversationLabels({
    agent,
    workspace,
    hostLabel,
    multiHost,
    fallbackTitle: t("common.conversation"),
  });
  return {
    agent,
    effectiveHostId: effectiveHostId ?? fallbackHostId,
    hostLabel: hostLabel ?? fallbackHostId,
    hostStatus,
    title: target ? labels.primary : null,
    project: labels.project,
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
  orientation,
  composerMode,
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
  orientation: SplitOrientation;
  composerMode: ComposerMode;
  compact: boolean;
  maximized: boolean;
  styles: SlotStyles;
  theme: Theme;
  fallbackHostId: string;
  navigation: Navigation;
  actions: SlotActions;
}) {
  const { t } = useSplitTranslation();
  const summary = useSummary(target, fallbackHostId);
  // On mobile/tablet, paint headers and divider on frame 1 before mounting heavy AgentChat.
  const [chatReady, setChatReady] = useState(Platform.OS === "web");
  useEffect(() => {
    if (chatReady) return;
    const frame = requestAnimationFrame(() => setChatReady(true));
    return () => cancelAnimationFrame(frame);
  }, [chatReady]);
  const place = [summary.project, summary.host].filter(Boolean).join(" · ");
  const heading = compact && orientation === "horizontal" ? place || summary.agentTitle || summary.title : summary.title;
  const subtitle =
    compact && orientation === "horizontal"
      ? [summary.status, place ? summary.agentTitle : null].filter(Boolean).join(" · ")
      : [summary.project, summary.host, summary.status, summary.agentTitle].filter(Boolean).join(" · ");

  const hostOffline = isHostOffline(summary.hostStatus);
  const missingSettled = useMissingSettled(
    !summary.agent && summary.hostStatus === "online",
    `${summary.effectiveHostId}:${target.agentId}`,
  );
  const canMaximize = !compact;

  return (
    <View style={styles.fill}>
      <View style={styles.header}>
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
            <Text style={styles.title} numberOfLines={1}>
              {heading}
            </Text>
            <Icon name="ChevronDown" size={13} color={theme.colors.foregroundMuted} />
          </View>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </Pressable>
        <View style={styles.actions}>
          {/* How this conversation is shown. */}
          {hasAgentChat && !hostOffline && !missingSettled ? (
            <ReadOnlyToggle
              mode={composerMode}
              showLabel={!compact}
              theme={theme}
              styles={styles}
              onPress={() => actions.onCycleComposer(side)}
            />
          ) : null}
          {canMaximize ? (
            <IconButton
              icon={maximized ? "Minimize2" : "Maximize2"}
              title={maximized ? t("slot.restore") : t("slot.maximize")}
              theme={theme}
              styles={styles}
              onPress={() => actions.onToggleMaximize(side)}
            />
          ) : null}
          {/* Leave the split view: open the conversation where it lives, or remove it from here. */}
          {navigation && summary.agent && !hostOffline ? (
            <IconButton
              icon="SquareArrowOutUpRight"
              title={t("slot.openInWorkspace")}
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
                composer={composerPropFor(composerMode)}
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

export const PickerSlot = memo(function PickerSlot({
  side,
  orientation = "horizontal",
  subtitle,
  cancellable,
  layoutToggle,
  marks,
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
  styles: SlotStyles;
  theme: Theme;
  layout: PluginScreenProps["layout"];
  onCancel(): void;
  onPick(side: Side, picked: PickedConversation): void;
}) {
  const { t } = useSplitTranslation();
  const handlePick = useCallback(
    (picked: PickedConversation) => onPick(side, picked),
    [onPick, side],
  );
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
      <Suspense fallback={<SlotLoading theme={theme} styles={styles} />}>
        <ConversationPicker
          theme={theme}
          layout={layout}
          marks={marks}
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
  fallbackHostId,
  theme,
  styles,
  onSelect,
  onToggleStacked,
}: {
  active: Side;
  slots: Slots;
  fallbackHostId: string;
  theme: Theme;
  styles: SlotStyles;
  onSelect(side: Side): void;
  onToggleStacked(): void;
}) {
  const { t } = useSplitTranslation();
  const stackTitle = t("slot.switchToStacked");
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {SIDES.map((side) => (
        <SideTab
          key={side}
          side={side}
          target={slots[side]}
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
        <Icon name="Rows2" size={16} color={theme.colors.foregroundMuted} />
      </Pressable>
    </View>
  );
}

function SideTab({
  side,
  target,
  fallbackHostId,
  active,
  theme,
  styles,
  onSelect,
}: {
  side: Side;
  target: AgentTarget | null;
  fallbackHostId: string;
  active: boolean;
  theme: Theme;
  styles: SlotStyles;
  onSelect(side: Side): void;
}) {
  const { t } = useSplitTranslation();
  const summary = useSummary(target, fallbackHostId);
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
