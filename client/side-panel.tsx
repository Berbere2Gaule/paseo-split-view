import type {
  PluginTabPlacement,
  PluginWorkspaceLayout,
  PluginWorkspacePanelProps,
} from "@getpaseo/plugin/client";
import { useTabState, useWorkspace, useWorkspaceLayout } from "@getpaseo/plugin/client";
import { AgentChat, Icon } from "@getpaseo/plugin/client/ui";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { z } from "zod";
import { COMPOSER_MODE_VALUES, DEFAULT_COMPOSER_MODE } from "../shared/settings";
import { useSplitTranslation } from "./i18n";
import { ConversationPicker, type PickedConversation } from "./picker";
import {
  formatConversationLabels,
  isHostOffline,
  openAgentInPaseo,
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
import { ActionButton, IconButton, LINE_ICON, StatusDot, textSize, titleSize, TOUCH } from "./ui";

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
        gap: TOUCH ? 4 : 8,
        paddingLeft: 10,
        paddingRight: 6,
        paddingVertical: TOUCH ? 0 : 3,
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      barText: { flex: 1, minWidth: 0, color: theme.colors.foregroundMuted, fontSize: textSize(theme) },
      error: { color: theme.colors.statusDanger, fontSize: textSize(theme), padding: 12 },
      empty: {
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 8,
        padding: 20,
      },
      emptyTitle: { color: theme.colors.foreground, fontSize: titleSize(theme) },
      emptyText: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        textAlign: "center" as const,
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
            <Icon name="ListTree" size={LINE_ICON} color={theme.colors.foregroundMuted} />
            <Text style={styles.barText} numberOfLines={1}>
              {t("panel.switchConversation")}
            </Text>
            <IconButton
              icon="X"
              title={t("common.cancel")}
              theme={theme}
              onPress={() => setPicking(false)}
            />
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
          <StatusDot color={theme.colors.statusDanger} />
        ) : tone === "idle" ? null : (
          <StatusDot color={toneColor(theme, tone)} />
        )}
        <Text style={styles.barText} numberOfLines={1}>
          {barLabel}
        </Text>
        {typeof AgentChat === "function" && !hostOffline && !missingSettled ? (
          <IconButton
            icon="Eye"
            title={readOnlyToggleTitle(t, composerMode)}
            role="switch"
            state={{ checked: watchMode }}
            selected={watchMode}
            color={watchMode ? theme.colors.accent : undefined}
            label={
              watchMode && !layout.compact
                ? { text: t("slot.readOnly"), color: theme.colors.accent }
                : null
            }
            theme={theme}
            onPress={() => setPanelState({ composerMode: nextComposerMode(composerMode) })}
          />
        ) : null}
        <IconButton
          icon="ListTree"
          title={t("panel.switchConversation")}
          label={
            layout.compact ? null : { text: t("panel.switchShort"), color: theme.colors.foreground }
          }
          theme={theme}
          onPress={() => setPicking(true)}
        />
        {navigation && agent && !hostOffline ? (
          <IconButton
            icon="SquareArrowOutUpRight"
            title={t("slot.openInWorkspace")}
            label={
              layout.compact
                ? null
                : { text: t("panel.openInWorkspaceShort"), color: theme.colors.foreground }
            }
            theme={theme}
            onPress={() => openAgentInPaseo(navigation, agentId, effectiveHostId, host.id)}
          />
        ) : null}
      </View>
      <View style={styles.fill}>
        {hostOffline ? (
          <View style={styles.empty}>
            <Icon name="WifiOff" size={24} color={theme.colors.foregroundMuted} />
            <Text style={styles.emptyTitle}>{t("slot.hostOfflineTitle")}</Text>
            <Text style={styles.emptyText}>{t("slot.hostOfflineDetail", { host: hostLabel })}</Text>
            <ActionButton
              label={t("slot.chooseAnother")}
              theme={theme}
              onPress={() => setPicking(true)}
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
              onPress={() => setPicking(true)}
            />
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
