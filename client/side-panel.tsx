import type {
  PluginTabPlacement,
  PluginWorkspaceLayout,
  PluginWorkspacePanelProps,
} from "@getpaseo/plugin/client";
import { useTabState, useWorkspace, useWorkspaceLayout } from "@getpaseo/plugin/client";
import { AgentChat, Icon } from "@getpaseo/plugin/client/ui";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { z } from "zod";
import { COMPOSER_MODE_VALUES, DEFAULT_COMPOSER_MODE } from "../shared/settings";
import { useSplitTranslation } from "./i18n";
import { ConversationPicker, type PickedConversation } from "./picker";
import {
  formatConversationLabels,
  isHostOffline,
  readOnlyToggleTitle,
  selectSlotAgent,
  selectWorkspaceDisplay,
  statusText,
  toneColor,
  toneOf,
  useAgentByTarget,
  useHostInfo,
  useMissingSettled,
} from "./status";
import { composerPropFor, nextComposerMode, setCompactViewport } from "./store";

export const SIDE_PANEL_ID = "conversation";
const AGENT_PANEL = "paseo/agent";

export const sidePanelParams = z.object({
  agentId: z.string().optional(),
  hostId: z.string().optional(),
  /** Tells apart two pickers opened in the same workspace. */
  nonce: z.string().optional(),
});

const panelStateSchema = z.object({
  composerMode: z.enum(COMPOSER_MODE_VALUES).catch(DEFAULT_COMPOSER_MODE).default(DEFAULT_COMPOSER_MODE),
});

const DEFAULT_PANEL_STATE = { composerMode: DEFAULT_COMPOSER_MODE };

type Params = z.infer<typeof sidePanelParams>;

export function sidePanelIdentity(params: Readonly<Params>): string {
  if (params.agentId) {
    return params.hostId ? `${params.hostId}:${params.agentId}` : params.agentId;
  }
  return `picker:${params.nonce ?? ""}`;
}

/**
 * Opens a conversation picker in a new Paseo pane to the right of the focused one (desktop/web).
 * Returns false if the workspace layout refuses a split so callers can fall back cleanly.
 */
export function openBeside(layout: PluginWorkspaceLayout): boolean {
  try {
    const paneId = layout.get().focusedPaneId;
    const placement: PluginTabPlacement = paneId
      ? { type: "split", paneId, side: "right", size: 0.5 }
      : { type: "beside" };
    layout.open(
      { panelId: SIDE_PANEL_ID, params: { nonce: Date.now().toString(36) } },
      { placement },
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Shows the chosen conversation in place of the picker tab. A conversation of this workspace on
 * the same host opens as its own native Paseo tab (focusing it in place if already open elsewhere
 * rather than yanking it from another pane); one from another workspace or host opens in this panel.
 */
function showInPane(
  layout: PluginWorkspaceLayout,
  pickerTabId: string,
  workspaceId: string,
  currentHostId: string,
  picked: PickedConversation,
) {
  const state = layout.get();
  const paneId = state.tabs.find((tab) => tab.id === pickerTabId)?.paneId ?? null;
  const placement: PluginTabPlacement = paneId ? { type: "pane", paneId } : { type: "focused" };
  if (picked.hostId === currentHostId && picked.workspaceId === workspaceId) {
    const existing = state.tabs.find(
      (tab) => tab.panelId === AGENT_PANEL && tab.params.agentId === picked.agentId,
    );
    if (existing) {
      // Respect the user's existing workspace layout instead of yanking the tab out of its pane.
      layout.focus(existing.id);
    } else {
      layout.open({ panelId: AGENT_PANEL, params: { agentId: picked.agentId } }, { placement });
    }
  } else {
    layout.open(
      { panelId: SIDE_PANEL_ID, params: { agentId: picked.agentId, hostId: picked.hostId } },
      { placement },
    );
  }
  layout.close(pickerTabId);
}

export function ConversationPanel({
  theme,
  layout,
  host,
  workspaceId,
  params,
  tab,
  navigation,
}: PluginWorkspacePanelProps<Params>) {
  const { t } = useSplitTranslation();
  const { setTitle } = tab;
  const agentId = params.agentId ?? null;
  const effectiveHostId = params.hostId || host.id;
  const agent = useAgentByTarget(agentId ? effectiveHostId : null, agentId, selectSlotAgent);
  const workspace = useWorkspace(agent ? agent.workspace : "", selectWorkspaceDisplay);
  const { labels: hostLabels, statuses: hostStatuses, multiHost } = useHostInfo();
  const workspaceLayout = useWorkspaceLayout(workspaceId);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [panelState, setPanelState] = useTabState(tab, panelStateSchema, DEFAULT_PANEL_STATE);
  const composerMode = panelState.composerMode;
  const watchMode = composerMode === "watch";

  useEffect(() => {
    setCompactViewport(layout.compact);
  }, [layout.compact]);

  const hostLabel = hostLabels.get(effectiveHostId) ?? effectiveHostId;
  const hostStatus = hostStatuses.get(effectiveHostId) ?? null;
  const hostOffline = isHostOffline(hostStatus);
  const missingSettled = useMissingSettled(
    Boolean(agentId) && !agent && hostStatus === "online",
    `${effectiveHostId}:${agentId ?? ""}`,
    effectiveHostId,
  );

  const labels = formatConversationLabels({
    agent,
    workspace,
    hostLabel,
    multiHost,
    fallbackTitle: t("common.conversation"),
  });

  useEffect(() => {
    setTitle(agentId && !picking ? labels.primary : t("picker.title"));
  }, [agentId, picking, labels.primary, setTitle, t]);

  const styles = useMemo(
    () => ({
      root: { flex: 1, minWidth: 0, minHeight: 0, backgroundColor: theme.colors.surface0 },
      bar: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      dot: { width: 8, height: 8, borderRadius: 4 },
      barText: { flex: 1, minWidth: 0, color: theme.colors.foregroundMuted, fontSize: theme.fontSize?.sm ?? 12 },
      link: { flexDirection: "row" as const, alignItems: "center" as const, gap: 4, padding: 4 },
      linkText: { color: theme.colors.foreground, fontSize: theme.fontSize?.sm ?? 12 },
      linkTextActive: { color: theme.colors.accent, fontSize: theme.fontSize?.sm ?? 12 },
      error: { color: theme.colors.statusDanger, fontSize: theme.fontSize?.sm ?? 12, padding: 12 },
      empty: {
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 8,
        padding: 20,
      },
      emptyTitle: { color: theme.colors.foreground, fontSize: theme.fontSize?.base ?? 14 },
      emptyText: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 13,
        textAlign: "center" as const,
      },
      primaryButton: {
        marginTop: 4,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 8,
        backgroundColor: theme.colors.accent,
      },
      primaryButtonText: {
        color: theme.colors.accentForeground,
        fontSize: theme.fontSize?.sm ?? 13,
      },
      fill: { flex: 1, minWidth: 0, minHeight: 0 },
    }),
    [theme],
  );

  const pick = useCallback(
    (picked: PickedConversation) => {
      if (agentId && picked.agentId === agentId && picked.hostId === effectiveHostId) {
        setPicking(false);
        return;
      }
      try {
        setError(null);
        showInPane(workspaceLayout, tab.id, workspaceId, host.id, picked);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    },
    [agentId, effectiveHostId, workspaceLayout, tab.id, workspaceId, host.id],
  );

  const defaultWorkspace = useMemo(
    () => ({ workspaceId, hostId: host.id }),
    [workspaceId, host.id],
  );

  if (!agentId || picking) {
    return (
      <View style={styles.root}>
        {picking && agentId ? (
          <View style={styles.bar}>
            <Icon name="ListTree" size={13} color={theme.colors.foregroundMuted} />
            <Text style={styles.barText} numberOfLines={1}>
              {t("panel.switchConversation")}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.cancel")}
              style={styles.link}
              onPress={() => setPicking(false)}
            >
              <Icon name="X" size={13} color={theme.colors.foregroundMuted} />
            </Pressable>
          </View>
        ) : null}
        {error ? <Text style={styles.error}>{t("panel.openError", { error })}</Text> : null}
        <ConversationPicker
          theme={theme}
          layout={layout}
          defaultWorkspace={defaultWorkspace}
          currentHostId={host.id}
          onPick={pick}
        />
      </View>
    );
  }

  const tone = toneOf(agent);
  const status = hostOffline ? t("status.offline") : statusText(agent, t);
  const placeParts = [labels.workspaceTitle ?? labels.project, labels.host, status].filter(Boolean);
  const barLabel = placeParts.length > 0 ? `${labels.primary} · ${placeParts.join(" · ")}` : labels.primary;

  return (
    <View style={styles.root}>
      <View style={styles.bar}>
        {hostOffline ? (
          <View style={[styles.dot, { backgroundColor: theme.colors.statusDanger }]} />
        ) : tone === "idle" ? null : (
          <View style={[styles.dot, { backgroundColor: toneColor(theme, tone) }]} />
        )}
        <Text style={styles.barText} numberOfLines={1}>
          {barLabel}
        </Text>
        {typeof AgentChat === "function" && !hostOffline && !missingSettled ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: watchMode }}
            accessibilityLabel={readOnlyToggleTitle(t, composerMode)}
            {...({ title: readOnlyToggleTitle(t, composerMode) } as object)}
            style={styles.link}
            onPress={() => setPanelState({ composerMode: nextComposerMode(composerMode) })}
          >
            <Icon
              name="Eye"
              size={13}
              color={watchMode ? theme.colors.accent : theme.colors.foregroundMuted}
            />
            {watchMode && !layout.compact ? (
              <Text style={styles.linkTextActive}>{t("slot.readOnly")}</Text>
            ) : null}
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("panel.switchConversation")}
          {...({ title: t("panel.switchConversation") } as object)}
          style={styles.link}
          onPress={() => setPicking(true)}
        >
          <Icon name="ListTree" size={13} color={theme.colors.foregroundMuted} />
          {layout.compact ? null : <Text style={styles.linkText}>{t("panel.switchShort")}</Text>}
        </Pressable>
        {navigation && agent && !hostOffline ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("slot.openInWorkspace")}
            style={styles.link}
            onPress={() => navigation.openAgent({ agentId, serverId: effectiveHostId })}
          >
            <Icon name="SquareArrowOutUpRight" size={13} color={theme.colors.foreground} />
            {layout.compact ? null : <Text style={styles.linkText}>{t("panel.openInWorkspaceShort")}</Text>}
          </Pressable>
        ) : null}
      </View>
      <View style={styles.fill}>
        {hostOffline ? (
          <View style={styles.empty}>
            <Icon name="WifiOff" size={24} color={theme.colors.foregroundMuted} />
            <Text style={styles.emptyTitle}>{t("slot.hostOfflineTitle")}</Text>
            <Text style={styles.emptyText}>{t("slot.hostOfflineDetail", { host: hostLabel })}</Text>
            <Pressable
              accessibilityRole="button"
              style={styles.primaryButton}
              onPress={() => setPicking(true)}
            >
              <Text style={styles.primaryButtonText}>{t("slot.chooseAnother")}</Text>
            </Pressable>
          </View>
        ) : missingSettled ? (
          <View style={styles.empty}>
            <Icon name="MessageSquareOff" size={24} color={theme.colors.foregroundMuted} />
            <Text style={styles.emptyTitle}>{t("slot.missingTitle")}</Text>
            <Text style={styles.emptyText}>{t("slot.missingDetail")}</Text>
            <Pressable
              accessibilityRole="button"
              style={styles.primaryButton}
              onPress={() => setPicking(true)}
            >
              <Text style={styles.primaryButtonText}>{t("slot.chooseAnother")}</Text>
            </Pressable>
          </View>
        ) : typeof AgentChat === "function" ? (
          <Suspense fallback={<View style={styles.fill} />}>
            <AgentChat
              agentId={agentId}
              hostId={effectiveHostId}
              composer={composerPropFor(composerMode)}
            />
          </Suspense>
        ) : (
          <Text style={styles.error}>{t("slot.unsupported")}</Text>
        )}
      </View>
    </View>
  );
}
