import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, useComposers, usePaseo, useWorkspace } from "@getpaseo/plugin/client";
import { copyText, Icon, Modal, useToast } from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Text,
  View,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from "react-native";
import type { Translate } from "./i18n";
import { fetchLastReply } from "./last-reply";
import { Pill } from "./picker-controls";
import {
  formatConversationLabels,
  isHostOffline,
  selectSlotAgent,
  selectWorkspaceDisplay,
  useAgentRefPair,
  useHostInfo,
} from "./status";
import {
  applyForwardPrefix,
  setComposerMode,
  sidePlacement,
  targetHostId,
  type AgentTarget,
  type Side,
  type SplitOrientation,
} from "./store";
import { ActionButton, LINE_ICON, MessageEditor, textSize, titleSize } from "./ui";

type Theme = PluginHostProps["theme"];

const hasModal = typeof Modal === "function";
const hasCopyText = typeof copyText === "function";
const hasUseToast = typeof useToast === "function";

export const canForwardAnswer = hasModal;

export interface ForwardRequest {
  readonly fromSide: Side;
  readonly toSide: Side;
  readonly orientation: SplitOrientation;
  readonly sameWorkspace: boolean;
  readonly source: AgentTarget;
  readonly target: AgentTarget;
}

function useOptionalToast() {
  return hasUseToast ? useToast() : null;
}

function ForwardAnswerModalBody({
  request,
  currentHostId,
  compact,
  theme,
  t,
  onOpenChange,
}: {
  request: ForwardRequest;
  currentHostId: string;
  compact: boolean;
  theme: Theme;
  t: Translate;
  onOpenChange(open: boolean): void;
}) {
  const paseo = usePaseo();
  const toast = useOptionalToast();
  const { labels: hostLabels, statuses: hostStatuses, multiHost } = useHostInfo();
  const sourceHostId = targetHostId(request.source, currentHostId);
  const destHostId = targetHostId(request.target, currentHostId);
  const [sourceRef, targetRef] = useAgentRefPair(
    sourceHostId,
    request.source.agentId,
    destHostId,
    request.target.agentId,
  );
  const targetAgent = useAgent(targetRef ?? "", selectSlotAgent);
  const targetWorkspace = useWorkspace(
    targetAgent ? targetAgent.workspace : "",
    selectWorkspaceDisplay,
  );
  const targetLabels = formatConversationLabels({
    agent: targetAgent,
    workspace: targetWorkspace,
    hostLabel: hostLabels.get(destHostId) ?? destHostId,
    multiHost,
    preferAgentTitle: request.sameWorkspace || Boolean(targetAgent?.parentAgentId),
    fallbackTitle: t("common.conversation"),
  });
  const destPlaceKey = {
    left: "forward.destLeft",
    right: "forward.destRight",
    top: "forward.destTop",
    bottom: "forward.destBottom",
  } as const;
  const destDirection = t(destPlaceKey[sidePlacement(request.toSide, request.orientation)]);
  const targetMeta = [
    targetAgent?.model,
    targetLabels.workspaceTitle ?? targetLabels.project,
    targetLabels.host,
  ]
    .filter(Boolean)
    .join(" · ");
  const sameHostAsPlugin = destHostId === currentHostId;
  const composerSelector = useMemo(
    () => ({ agentId: sameHostAsPlugin ? request.target.agentId : "" }),
    [sameHostAsPlugin, request.target.agentId],
  );
  const targetComposers = useComposers(composerSelector);
  const targetComposer = sameHostAsPlugin ? (targetComposers[0] ?? null) : null;
  const targetOffline = isHostOffline(hostStatuses.get(destHostId) ?? null);

  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const presets = useMemo(
    () =>
      [
        { id: "critique", label: t("forward.presetCritique"), prefix: t("forward.prefixCritique") },
        { id: "summarize", label: t("forward.presetSummarize"), prefix: t("forward.prefixSummarize") },
        { id: "continue", label: t("forward.presetContinue"), prefix: t("forward.prefixContinue") },
      ] as const,
    [t],
  );

  const handleTogglePreset = useCallback(
    (presetId: string) => {
      const prevPreset = presets.find((p) => p.id === activePreset) ?? null;
      const nextId = activePreset === presetId ? null : presetId;
      const nextPreset = nextId ? (presets.find((p) => p.id === nextId) ?? null) : null;
      setText((currentText) =>
        applyForwardPrefix(currentText, prevPreset?.prefix ?? null, nextPreset?.prefix ?? null),
      );
      setActivePreset(nextId);
    },
    [activePreset, presets],
  );

  const styles = useMemo(
    () => ({
      destRow: {
        flexDirection: "row" as const,
        alignItems: "flex-start" as const,
        gap: 8,
        marginBottom: 10,
      },
      destBody: {
        flex: 1,
        minWidth: 0,
        gap: 2,
      },
      destLabel: {
        color: theme.colors.foreground,
        fontSize: titleSize(theme),
      },
      destMeta: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
      },
      statusRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingVertical: 14,
      },
      muted: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        flexShrink: 1,
      },
      presetRow: {
        flexDirection: "row" as const,
        flexWrap: "wrap" as const,
        gap: 6,
        marginBottom: 8,
      },
      editor: { marginBottom: 10 },
      hint: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        marginBottom: 10,
      },
      error: {
        color: theme.colors.statusDanger,
        fontSize: textSize(theme),
        marginBottom: 10,
      },
      actions: {
        flexDirection: "row" as const,
        flexWrap: "wrap" as const,
        gap: 8,
      },
    }),
    [theme],
  );

  useEffect(() => {
    if (!sourceRef) {
      setLoading(false);
      setLoadError(t("forward.unavailable"));
      return;
    }
    let cancelled = false;
    setLoading(true);
    setActivePreset(null);
    setLoadError(null);
    setActionError(null);

    const fetchLast = async () => {
      try {
        const reply = await fetchLastReply(paseo, sourceRef);
        if (cancelled) return;
        if (!reply) {
          setLoadError(t("forward.empty"));
        } else {
          setText(reply);
        }
        setLoading(false);
      } catch (cause) {
        if (cancelled) return;
        setLoadError(cause instanceof Error ? cause.message : String(cause));
        setLoading(false);
      }
    };

    void fetchLast();
    return () => {
      cancelled = true;
    };
  }, [sourceRef, paseo, t]);

  const trimmed = text.trim();
  const canAct = Boolean(trimmed) && !loading && !sending;

  const handleInsertDraft = useCallback(() => {
    if (!trimmed || !targetComposer) return;
    setActionError(null);
    try {
      // Ensure the destination pane's composer is visible if it was in read-only mode.
      setComposerMode(request.toSide, "full");
      const prefix =
        targetComposer.prompt.length > 0 && !targetComposer.prompt.endsWith("\n") ? "\n\n" : "";
      targetComposer.insertText(`${prefix}${trimmed}`);
      toast?.show(t("forward.insertedToast"), { variant: "success" });
      onOpenChange(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [trimmed, targetComposer, request.toSide, toast, t, onOpenChange]);

  const handleSendQueued = useCallback(async () => {
    if (!trimmed || !targetRef || targetOffline || sending) return;
    setSending(true);
    setActionError(null);
    try {
      await paseo.agents.ref(targetRef).send(trimmed, { activeTurnBehavior: "queue" });
      toast?.show(t("forward.sentToast"), { variant: "success" });
      onOpenChange(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
      setSending(false);
    }
  }, [trimmed, targetRef, targetOffline, sending, paseo, toast, t, onOpenChange]);

  const handleCopy = useCallback(async () => {
    if (!trimmed || !hasCopyText) return;
    setActionError(null);
    try {
      await copyText(trimmed);
      toast?.show(t("forward.copiedToast"), { variant: "success" });
      onOpenChange(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [trimmed, toast, t, onOpenChange]);

  const canInsertDraft = Boolean(targetComposer && !targetOffline);
  const canSendQueued = Boolean(targetRef && !targetOffline);

  const handleKeyPress = useCallback(
    (event: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
      if (Platform.OS !== "web" || !canAct) return;
      const native = event.nativeEvent as { key?: string; metaKey?: boolean; ctrlKey?: boolean };
      if (native.key === "Enter" && (native.metaKey || native.ctrlKey)) {
        (event as { preventDefault?: () => void }).preventDefault?.();
        if (canInsertDraft) handleInsertDraft();
        else if (canSendQueued) void handleSendQueued();
      }
    },
    [canAct, canInsertDraft, canSendQueued, handleInsertDraft, handleSendQueued],
  );

  return (
    <Modal.Content>
      <View style={styles.destRow}>
        <Icon name="Forward" size={LINE_ICON} color={theme.colors.foregroundMuted} />
        <View style={styles.destBody}>
          <Text style={styles.destLabel} numberOfLines={1} ellipsizeMode="middle">
            {destDirection} · {targetLabels.primary}
          </Text>
          {targetMeta ? (
            <Text style={styles.destMeta} numberOfLines={1}>
              {targetMeta}
            </Text>
          ) : null}
        </View>
      </View>

      {loading ? (
        <View style={styles.statusRow}>
          <ActivityIndicator size="small" color={theme.colors.foregroundMuted} />
          <Text style={styles.muted}>{t("forward.loading")}</Text>
        </View>
      ) : loadError ? (
        <Text style={styles.muted}>{loadError}</Text>
      ) : (
        <>
          <View role="radiogroup" style={styles.presetRow}>
            {presets.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <Pill
                  key={preset.id}
                  role="radio"
                  label={preset.label}
                  active={active}
                  theme={theme}
                  onPress={() => handleTogglePreset(preset.id)}
                />
              );
            })}
          </View>
          <View style={styles.editor}>
            <MessageEditor
              value={text}
              onChangeText={setText}
              onKeyPress={handleKeyPress}
              placeholder={t("forward.previewPlaceholder")}
              accessibilityLabel={t("forward.previewLabel")}
              minHeight={compact ? 84 : 130}
              maxHeight={compact ? 140 : 260}
              theme={theme}
            />
          </View>

          {!canInsertDraft && !targetOffline && !sameHostAsPlugin ? (
            <Text style={styles.hint}>{t("forward.remoteHostHint")}</Text>
          ) : null}

          {targetOffline ? <Text style={styles.hint}>{t("forward.targetOfflineHint")}</Text> : null}

          {actionError ? <Text style={styles.error}>{actionError}</Text> : null}

          <View style={styles.actions}>
            {canInsertDraft ? (
              <ActionButton
                grow
                icon="PenLine"
                label={t("forward.insertDraft")}
                disabled={!canAct}
                theme={theme}
                onPress={handleInsertDraft}
              />
            ) : null}

            {canSendQueued ? (
              <ActionButton
                grow
                variant={canInsertDraft ? "secondary" : "primary"}
                icon="Send"
                label={sending ? t("forward.sending") : t("forward.sendQueued")}
                busy={sending}
                disabled={!canAct}
                theme={theme}
                onPress={() => void handleSendQueued()}
              />
            ) : null}

            {hasCopyText ? (
              <ActionButton
                grow
                variant={canInsertDraft || canSendQueued ? "secondary" : "primary"}
                icon="Copy"
                label={t("forward.copy")}
                disabled={!canAct}
                theme={theme}
                onPress={() => void handleCopy()}
              />
            ) : null}
          </View>
        </>
      )}
    </Modal.Content>
  );
}

export const ForwardAnswerModal = memo(function ForwardAnswerModal({
  request,
  currentHostId,
  compact,
  theme,
  t,
  onClose,
}: {
  request: ForwardRequest | null;
  currentHostId: string;
  compact: boolean;
  theme: Theme;
  t: Translate;
  onClose(): void;
}) {
  const onOpenChange = useCallback(
    (open: boolean) => {
      if (!open) onClose();
    },
    [onClose],
  );
  if (!hasModal || !request) return null;
  return (
    <Modal
      open
      onOpenChange={onOpenChange}
      title={t("forward.modalTitle")}
      icon={<Icon name="Forward" size={16} color={theme.colors.foreground} />}
    >
      <ForwardAnswerModalBody
        request={request}
        currentHostId={currentHostId}
        compact={compact}
        theme={theme}
        t={t}
        onOpenChange={onOpenChange}
      />
    </Modal>
  );
});
