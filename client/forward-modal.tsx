import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, useComposers, usePaseo, useWorkspace } from "@getpaseo/plugin/client";
import {
  copyText,
  Icon,
  Modal,
  TextInput as HostTextInput,
  useToast,
} from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput as NativeTextInput,
  View,
} from "react-native";
import type { Translate } from "./i18n";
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
  extractLastAssistantMessage,
  setComposerMode,
  sidePlacement,
  targetHostId,
  type AgentTarget,
  type Side,
  type SplitOrientation,
} from "./store";

type Theme = PluginHostProps["theme"];

const hasModal = typeof Modal === "function";
const hasCopyText = typeof copyText === "function";
const hasUseToast = typeof useToast === "function";
const Input = HostTextInput ?? NativeTextInput;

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
  theme,
  t,
  onOpenChange,
}: {
  request: ForwardRequest;
  currentHostId: string;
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
        fontSize: theme.fontSize?.sm ?? 13,
      },
      destMeta: {
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
      },
      statusRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingVertical: 14,
      },
      muted: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 13,
        flexShrink: 1,
      },
      presetRow: {
        flexDirection: "row" as const,
        flexWrap: "wrap" as const,
        gap: 6,
        marginBottom: 8,
      },
      presetChip: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      presetChipActive: {
        borderColor: theme.colors.accent,
        backgroundColor: theme.colors.surface2,
      },
      presetText: {
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
      },
      presetTextActive: {
        color: theme.colors.accent,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
      },
      editor: {
        minHeight: 130,
        maxHeight: 260,
        paddingHorizontal: 10,
        paddingVertical: 9,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
        textAlignVertical: "top" as const,
        marginBottom: 10,
      },
      hint: {
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
        marginBottom: 10,
      },
      error: {
        color: theme.colors.statusDanger,
        fontSize: theme.fontSize?.sm ?? 12,
        marginBottom: 10,
      },
      actions: {
        flexDirection: "row" as const,
        flexWrap: "wrap" as const,
        gap: 8,
      },
      primaryBtn: {
        flexGrow: 1,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 6,
        paddingVertical: 9,
        paddingHorizontal: 12,
        borderRadius: 8,
        backgroundColor: theme.colors.accent,
      },
      primaryBtnText: {
        color: theme.colors.accentForeground,
        fontSize: theme.fontSize?.sm ?? 13,
        flexShrink: 1,
        textAlign: "center" as const,
      },
      secondaryBtn: {
        flexGrow: 1,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 6,
        paddingVertical: 9,
        paddingHorizontal: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      secondaryBtnText: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
        flexShrink: 1,
        textAlign: "center" as const,
      },
      disabled: { opacity: 0.5 },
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
        const page = await paseo.agents.ref(sourceRef).timeline.refetch({
          direction: "tail",
          limit: 30,
          projection: "projected",
          wholeTurns: true,
        });
        if (cancelled) return;
        const reply = extractLastAssistantMessage(page.entries);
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

  return (
    <Modal.Content>
      <View style={styles.destRow}>
        <Icon name="Forward" size={14} color={theme.colors.foregroundMuted} />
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
          <View style={styles.presetRow}>
            {presets.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <Pressable
                  key={preset.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.presetChip, active ? styles.presetChipActive : null]}
                  onPress={() => handleTogglePreset(preset.id)}
                >
                  <Text style={active ? styles.presetTextActive : styles.presetText}>
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Input
            value={text}
            onChangeText={setText}
            multiline
            placeholder={t("forward.previewPlaceholder")}
            placeholderTextColor={theme.colors.foregroundMuted}
            accessibilityLabel={t("forward.previewLabel")}
            style={styles.editor}
          />

          {!canInsertDraft && !targetOffline && !sameHostAsPlugin ? (
            <Text style={styles.hint}>{t("forward.remoteHostHint")}</Text>
          ) : null}

          {targetOffline ? <Text style={styles.hint}>{t("forward.targetOfflineHint")}</Text> : null}

          {actionError ? <Text style={styles.error}>{actionError}</Text> : null}

          <View style={styles.actions}>
            {canInsertDraft ? (
              <Pressable
                accessibilityRole="button"
                disabled={!canAct}
                style={[styles.primaryBtn, !canAct ? styles.disabled : null]}
                onPress={handleInsertDraft}
              >
                <Icon name="PenLine" size={14} color={theme.colors.accentForeground} />
                <Text style={styles.primaryBtnText}>{t("forward.insertDraft")}</Text>
              </Pressable>
            ) : null}

            {canSendQueued ? (
              <Pressable
                accessibilityRole="button"
                disabled={!canAct}
                style={[
                  !canInsertDraft ? styles.primaryBtn : styles.secondaryBtn,
                  !canAct ? styles.disabled : null,
                ]}
                onPress={() => void handleSendQueued()}
              >
                {sending ? (
                  <ActivityIndicator
                    size="small"
                    color={!canInsertDraft ? theme.colors.accentForeground : theme.colors.foreground}
                  />
                ) : (
                  <Icon
                    name="Send"
                    size={14}
                    color={!canInsertDraft ? theme.colors.accentForeground : theme.colors.foreground}
                  />
                )}
                <Text style={!canInsertDraft ? styles.primaryBtnText : styles.secondaryBtnText}>
                  {sending ? t("forward.sending") : t("forward.sendQueued")}
                </Text>
              </Pressable>
            ) : null}

            {hasCopyText ? (
              <Pressable
                accessibilityRole="button"
                disabled={!canAct}
                style={[
                  !canInsertDraft && !canSendQueued ? styles.primaryBtn : styles.secondaryBtn,
                  !canAct ? styles.disabled : null,
                ]}
                onPress={() => void handleCopy()}
              >
                <Icon
                  name="Copy"
                  size={14}
                  color={
                    !canInsertDraft && !canSendQueued
                      ? theme.colors.accentForeground
                      : theme.colors.foreground
                  }
                />
                <Text
                  style={
                    !canInsertDraft && !canSendQueued
                      ? styles.primaryBtnText
                      : styles.secondaryBtnText
                  }
                >
                  {t("forward.copy")}
                </Text>
              </Pressable>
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
  theme,
  t,
  onClose,
}: {
  request: ForwardRequest | null;
  currentHostId: string;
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
        theme={theme}
        t={t}
        onOpenChange={onOpenChange}
      />
    </Modal>
  );
});
