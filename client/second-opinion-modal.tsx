import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, usePaseo, useWorkspace } from "@getpaseo/plugin/client";
import { Icon, Modal } from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Text,
  View,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from "react-native";
import { createFormStyles } from "./form-styles";
import type { Translate } from "./i18n";
import { fetchLastReply } from "./last-reply";
import { ProviderModelFields, useProviderChoice } from "./provider-choice";
import {
  formatConversationLabels,
  selectSlotAgent,
  selectWorkspaceDisplay,
  useAgentRefPair,
  useHostInfo,
} from "./status";
import {
  pickSecondOpinionChoice,
  targetHostId,
  type AgentTarget,
  type ProviderChoice,
  type ResolvedProvider,
  type Side,
} from "./store";
import { ActionButton, MessageEditor, textSize } from "./ui";

type Theme = PluginHostProps["theme"];

const hasModal = typeof Modal === "function";

export const canAskSecondOpinion = hasModal;

export interface SecondOpinionRequest {
  readonly source: AgentTarget;
  /** Side facing `source` when the modal opened. */
  readonly toSide: Side;
  /** Existing conversation currently open on `toSide`, if any. */
  readonly replacing?: AgentTarget | null;
}

/** The last model asked for a second opinion, kept apart from the "New conversation" choice. */
let lastOpinionChoice: ProviderChoice | null = null;

const selectWorkspaceFolder = (workspace: PluginWorkspaceSnapshot) => ({
  ref: workspace.ref,
  directory: workspace.directory,
});

function SecondOpinionModalBody({
  request,
  currentHostId,
  compact,
  theme,
  t,
  onClose,
  onCreated,
}: {
  request: SecondOpinionRequest;
  currentHostId: string;
  compact: boolean;
  theme: Theme;
  t: Translate;
  onClose(): void;
  onCreated(request: SecondOpinionRequest, created: AgentTarget): void;
}) {
  const paseo = usePaseo();
  const { labels: hostLabels, multiHost } = useHostInfo();
  const hostId = targetHostId(request.source, currentHostId);
  const replacingHostId = request.replacing ? targetHostId(request.replacing, currentHostId) : null;
  const [sourceRef, replacingRef] = useAgentRefPair(
    hostId,
    request.source.agentId,
    replacingHostId,
    request.replacing?.agentId ?? null,
  );
  const sourceAgent = useAgent(sourceRef ?? "", selectSlotAgent);
  const workspace = useWorkspace(sourceAgent ? sourceAgent.workspace : "", selectWorkspaceFolder);
  const replacingAgent = useAgent(replacingRef ?? "", selectSlotAgent);
  const replacingWorkspace = useWorkspace(
    replacingAgent ? replacingAgent.workspace : "",
    selectWorkspaceDisplay,
  );
  const replacingTitle = useMemo(() => {
    if (!request.replacing || (!replacingAgent && !replacingWorkspace)) return null;
    const sameWorkspace = Boolean(
      sourceAgent && replacingAgent && sourceAgent.workspace.key === replacingAgent.workspace.key,
    );
    return formatConversationLabels({
      agent: replacingAgent,
      workspace: replacingWorkspace,
      hostLabel: replacingHostId ? (hostLabels.get(replacingHostId) ?? replacingHostId) : null,
      multiHost,
      preferAgentTitle: sameWorkspace || Boolean(replacingAgent?.parentAgentId),
      fallbackTitle: t("common.conversation"),
    }).primary;
  }, [request.replacing, replacingAgent, replacingWorkspace, sourceAgent, replacingHostId, hostLabels, multiHost, t]);
  const sourceProvider = sourceAgent?.provider ?? null;
  const sourceModel = sourceAgent?.model ?? null;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const clearCreateError = useCallback(() => setCreateError(null), []);
  const defaultChoice = useCallback(
    (providers: readonly ResolvedProvider[]) =>
      pickSecondOpinionChoice(
        providers,
        { provider: sourceProvider, model: sourceModel },
        lastOpinionChoice,
      ),
    [sourceProvider, sourceModel],
  );
  const providerState = useProviderChoice({
    hostId: workspace ? hostId : null,
    cwd: workspace?.directory ?? null,
    currentHostId,
    defaultChoice,
    onChange: clearCreateError,
  });
  const { choice } = providerState;

  const styles = useMemo(() => {
    const base = createFormStyles(theme);
    return {
      ...base,
      group: { ...base.group, marginBottom: compact ? 10 : 14 },
      footer: { ...base.footer, paddingTop: compact ? 8 : 12 },
      hint: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        marginBottom: compact ? 8 : 14,
      },
    };
  }, [theme, compact]);

  useEffect(() => {
    if (!sourceRef) {
      setLoading(false);
      setLoadError(t("forward.unavailable"));
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    const load = async () => {
      try {
        const reply = await fetchLastReply(paseo, sourceRef);
        if (cancelled) return;
        if (reply) setText(`${t("secondOpinion.prefix")}${reply}`);
        else setLoadError(t("forward.empty"));
      } catch (cause) {
        if (cancelled) return;
        setLoadError(cause instanceof Error ? cause.message : String(cause));
      }
      setLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [sourceRef, paseo, t]);

  const trimmed = text.trim();
  const canSubmit = Boolean(
    trimmed && !loading && !loadError && workspace && choice && !creating,
  );

  const handleCreate = useCallback(async () => {
    if (!canSubmit || !workspace || !choice) return;
    setCreating(true);
    setCreateError(null);
    try {
      const created = await paseo.workspaces.ref(workspace.ref).agents.create({
        config: { provider: `${choice.providerId}/${choice.modelId}` },
        prompt: trimmed,
      });
      lastOpinionChoice = choice;
      onClose();
      onCreated(request, { agentId: created.id, hostId });
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : String(cause));
      setCreating(false);
    }
  }, [canSubmit, workspace, choice, paseo, trimmed, onClose, onCreated, request, hostId]);

  const handleKeyPress = useCallback(
    (event: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
      if (Platform.OS !== "web" || !canSubmit) return;
      const native = event.nativeEvent as { key?: string; metaKey?: boolean; ctrlKey?: boolean };
      if (native.key === "Enter" && (native.metaKey || native.ctrlKey)) {
        (event as { preventDefault?: () => void }).preventDefault?.();
        void handleCreate();
      }
    },
    [canSubmit, handleCreate],
  );

  return (
    <Modal.Content>
      <Text style={styles.hint}>
        {replacingTitle
          ? t("secondOpinion.replacesHint", { title: replacingTitle })
          : t("secondOpinion.hint")}
      </Text>

      <ProviderModelFields state={providerState} hostId={hostId} theme={theme} t={t} />

      <View style={styles.group}>
        <Text style={styles.fieldLabel}>{t("secondOpinion.messageLabel")}</Text>
        {loading ? (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={theme.colors.foregroundMuted} />
            <Text style={styles.muted}>{t("forward.loading")}</Text>
          </View>
        ) : loadError ? (
          <Text style={styles.muted}>{loadError}</Text>
        ) : (
          <MessageEditor
            value={text}
            onChangeText={setText}
            onKeyPress={handleKeyPress}
            placeholder={t("forward.previewPlaceholder")}
            accessibilityLabel={t("secondOpinion.messageLabel")}
            minHeight={compact ? 76 : 130}
            maxHeight={compact ? 120 : 260}
            theme={theme}
          />
        )}
      </View>

      <View style={styles.footer}>
        {createError ? <Text style={styles.errorText}>{createError}</Text> : null}
        <ActionButton
          icon="Send"
          label={creating ? t("create.creating") : t("secondOpinion.submit")}
          busy={creating}
          disabled={!canSubmit}
          theme={theme}
          onPress={() => void handleCreate()}
        />
      </View>
    </Modal.Content>
  );
}

/** Asks another model, in the same workspace, to review the last reply of a conversation. */
export const SecondOpinionModal = memo(function SecondOpinionModal({
  request,
  currentHostId,
  compact,
  theme,
  t,
  onClose,
  onCreated,
}: {
  request: SecondOpinionRequest | null;
  currentHostId: string;
  compact: boolean;
  theme: Theme;
  t: Translate;
  onClose(): void;
  onCreated(request: SecondOpinionRequest, created: AgentTarget): void;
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
      title={t("secondOpinion.modalTitle")}
      icon={<Icon name="Scale" size={16} color={theme.colors.foreground} />}
    >
      <SecondOpinionModalBody
        request={request}
        currentHostId={currentHostId}
        compact={compact}
        theme={theme}
        t={t}
        onClose={onClose}
        onCreated={onCreated}
      />
    </Modal>
  );
});
