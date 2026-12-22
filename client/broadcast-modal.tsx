import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, usePaseo, useWorkspace } from "@getpaseo/plugin/client";
import {
  Icon,
  Modal,
  ProviderIcon,
  TextInput as HostTextInput,
  useToast,
} from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useMemo, useState } from "react";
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
import { targetHostId, type AgentTarget, type SplitOrientation } from "./store";

type Theme = PluginHostProps["theme"];

const hasModal = typeof Modal === "function";
const hasProviderIcon = typeof ProviderIcon === "function";
const hasUseToast = typeof useToast === "function";
const Input = HostTextInput ?? NativeTextInput;

export const canBroadcast = hasModal;

export interface BroadcastRequest {
  readonly left: AgentTarget;
  readonly right: AgentTarget;
  readonly orientation: SplitOrientation;
  readonly sameWorkspace: boolean;
}

function useOptionalToast() {
  return hasUseToast ? useToast() : null;
}

function BroadcastModalBody({
  request,
  currentHostId,
  theme,
  t,
  onOpenChange,
}: {
  request: BroadcastRequest;
  currentHostId: string;
  theme: Theme;
  t: Translate;
  onOpenChange(open: boolean): void;
}) {
  const paseo = usePaseo();
  const toast = useOptionalToast();
  const { labels: hostLabels, statuses: hostStatuses, multiHost } = useHostInfo();
  const leftHostId = targetHostId(request.left, currentHostId);
  const rightHostId = targetHostId(request.right, currentHostId);
  const [leftRef, rightRef] = useAgentRefPair(
    leftHostId,
    request.left.agentId,
    rightHostId,
    request.right.agentId,
  );
  const leftAgent = useAgent(leftRef ?? "", selectSlotAgent);
  const rightAgent = useAgent(rightRef ?? "", selectSlotAgent);
  const leftWorkspace = useWorkspace(leftAgent ? leftAgent.workspace : "", selectWorkspaceDisplay);
  const rightWorkspace = useWorkspace(
    rightAgent ? rightAgent.workspace : "",
    selectWorkspaceDisplay,
  );

  const leftLabels = formatConversationLabels({
    agent: leftAgent,
    workspace: leftWorkspace,
    hostLabel: hostLabels.get(leftHostId) ?? leftHostId,
    multiHost,
    preferAgentTitle: request.sameWorkspace || Boolean(leftAgent?.parentAgentId),
    fallbackTitle: t("common.conversation"),
  });
  const rightLabels = formatConversationLabels({
    agent: rightAgent,
    workspace: rightWorkspace,
    hostLabel: hostLabels.get(rightHostId) ?? rightHostId,
    multiHost,
    preferAgentTitle: request.sameWorkspace || Boolean(rightAgent?.parentAgentId),
    fallbackTitle: t("common.conversation"),
  });

  const leftOffline = isHostOffline(hostStatuses.get(leftHostId) ?? null);
  const rightOffline = isHostOffline(hostStatuses.get(rightHostId) ?? null);
  const canSendLeft = Boolean(leftRef && !leftOffline);
  const canSendRight = Boolean(rightRef && !rightOffline);
  const canSendBoth = canSendLeft && canSendRight;

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const styles = useMemo(
    () => ({
      targets: {
        gap: 6,
        marginBottom: 10,
      },
      targetRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 7,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      sideTag: {
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
      },
      targetTitle: {
        flex: 1,
        minWidth: 0,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
      },
      offlineTag: {
        color: theme.colors.statusDanger,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
      },
      editor: {
        minHeight: 110,
        maxHeight: 220,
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
      submitBtn: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 6,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 8,
        backgroundColor: theme.colors.accent,
      },
      submitText: {
        color: theme.colors.accentForeground,
        fontSize: theme.fontSize?.sm ?? 13,
      },
      disabled: { opacity: 0.5 },
    }),
    [theme],
  );

  const trimmed = text.trim();
  const canSubmit = Boolean(trimmed) && canSendBoth && !sending;

  const handleSendBoth = useCallback(async () => {
    if (!trimmed || !leftRef || !rightRef || !canSendBoth || sending) return;
    setSending(true);
    setError(null);
    const [leftRes, rightRes] = await Promise.allSettled([
      paseo.agents.ref(leftRef).send(trimmed, { activeTurnBehavior: "queue" }),
      paseo.agents.ref(rightRef).send(trimmed, { activeTurnBehavior: "queue" }),
    ]);
    const leftOk = leftRes.status === "fulfilled";
    const rightOk = rightRes.status === "fulfilled";
    if (leftOk && rightOk) {
      toast?.show(t("broadcast.sentBothToast"), { variant: "success" });
      onOpenChange(false);
      return;
    }
    setSending(false);
    if (leftOk || rightOk) {
      const failedTitle = leftOk ? rightLabels.primary : leftLabels.primary;
      setError(t("broadcast.partialError", { title: failedTitle }));
    } else {
      const reason =
        leftRes.reason instanceof Error
          ? leftRes.reason.message
          : String(leftRes.reason ?? "");
      setError(reason || t("broadcast.failedError"));
    }
  }, [
    trimmed,
    leftRef,
    rightRef,
    canSendBoth,
    sending,
    paseo,
    toast,
    t,
    onOpenChange,
    leftLabels.primary,
    rightLabels.primary,
  ]);

  const leftTag = t(request.orientation === "vertical" ? "broadcast.topTag" : "broadcast.leftTag");
  const rightTag = t(
    request.orientation === "vertical" ? "broadcast.bottomTag" : "broadcast.rightTag",
  );

  return (
    <Modal.Content>
      <View style={styles.targets}>
        <View style={styles.targetRow}>
          <Text style={styles.sideTag}>{leftTag}</Text>
          {hasProviderIcon && leftAgent ? (
            <ProviderIcon
              provider={leftAgent.provider}
              hostId={leftHostId}
              size={13}
              color={theme.colors.foregroundMuted}
            />
          ) : null}
          <Text style={styles.targetTitle} numberOfLines={1} ellipsizeMode="middle">
            {leftLabels.primary}
          </Text>
          {leftOffline ? <Text style={styles.offlineTag}>{t("status.offline")}</Text> : null}
        </View>
        <View style={styles.targetRow}>
          <Text style={styles.sideTag}>{rightTag}</Text>
          {hasProviderIcon && rightAgent ? (
            <ProviderIcon
              provider={rightAgent.provider}
              hostId={rightHostId}
              size={13}
              color={theme.colors.foregroundMuted}
            />
          ) : null}
          <Text style={styles.targetTitle} numberOfLines={1} ellipsizeMode="middle">
            {rightLabels.primary}
          </Text>
          {rightOffline ? <Text style={styles.offlineTag}>{t("status.offline")}</Text> : null}
        </View>
      </View>

      <Input
        value={text}
        onChangeText={setText}
        multiline
        placeholder={t("broadcast.placeholder")}
        placeholderTextColor={theme.colors.foregroundMuted}
        accessibilityLabel={t("broadcast.inputLabel")}
        style={styles.editor}
      />

      {!canSendBoth ? <Text style={styles.hint}>{t("broadcast.unavailableHint")}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit }}
        disabled={!canSubmit}
        style={[styles.submitBtn, !canSubmit ? styles.disabled : null]}
        onPress={() => void handleSendBoth()}
      >
        {sending ? (
          <ActivityIndicator size="small" color={theme.colors.accentForeground} />
        ) : (
          <Icon name="Send" size={14} color={theme.colors.accentForeground} />
        )}
        <Text style={styles.submitText}>
          {sending ? t("broadcast.sending") : t("broadcast.submit")}
        </Text>
      </Pressable>
    </Modal.Content>
  );
}

export const BroadcastModal = memo(function BroadcastModal({
  request,
  currentHostId,
  theme,
  t,
  onClose,
}: {
  request: BroadcastRequest | null;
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
      title={t("broadcast.modalTitle")}
      icon={<Icon name="Send" size={16} color={theme.colors.foreground} />}
    >
      <BroadcastModalBody
        request={request}
        currentHostId={currentHostId}
        theme={theme}
        t={t}
        onOpenChange={onOpenChange}
      />
    </Modal>
  );
});
