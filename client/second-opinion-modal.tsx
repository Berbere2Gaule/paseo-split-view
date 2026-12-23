import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, usePaseo, useWorkspace } from "@getpaseo/plugin/client";
import { Icon, Modal, TextInput as HostTextInput } from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput as NativeTextInput,
  View,
} from "react-native";
import { createFormStyles } from "./form-styles";
import type { Translate } from "./i18n";
import { fetchLastReply } from "./last-reply";
import { ProviderModelFields, useProviderChoice } from "./provider-choice";
import { selectSlotAgent, useAgentRef } from "./status";
import {
  pickSecondOpinionChoice,
  targetHostId,
  type AgentTarget,
  type ProviderChoice,
  type ResolvedProvider,
  type Side,
} from "./store";

type Theme = PluginHostProps["theme"];

const hasModal = typeof Modal === "function";
const Input = HostTextInput ?? NativeTextInput;

export const canAskSecondOpinion = hasModal;

export interface SecondOpinionRequest {
  readonly source: AgentTarget;
  /** Side facing `source` when the modal opened. */
  readonly toSide: Side;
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
  const hostId = targetHostId(request.source, currentHostId);
  const sourceRef = useAgentRef(hostId, request.source.agentId);
  const sourceAgent = useAgent(sourceRef ?? "", selectSlotAgent);
  const workspace = useWorkspace(sourceAgent ? sourceAgent.workspace : "", selectWorkspaceFolder);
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
        fontSize: theme.fontSize?.sm ?? 13,
        marginBottom: compact ? 8 : 14,
      },
      editor: {
        minHeight: compact ? 76 : 130,
        maxHeight: compact ? 120 : 260,
        paddingHorizontal: 10,
        paddingVertical: 9,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
        textAlignVertical: "top" as const,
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

  return (
    <Modal.Content>
      <Text style={styles.hint}>{t("secondOpinion.hint")}</Text>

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
          <Input
            value={text}
            onChangeText={setText}
            multiline
            placeholder={t("forward.previewPlaceholder")}
            placeholderTextColor={theme.colors.foregroundMuted}
            accessibilityLabel={t("secondOpinion.messageLabel")}
            style={styles.editor}
          />
        )}
      </View>

      <View style={styles.footer}>
        {createError ? <Text style={styles.errorText}>{createError}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSubmit }}
          disabled={!canSubmit}
          style={[styles.submitBtn, !canSubmit ? styles.submitBtnDisabled : null]}
          onPress={() => void handleCreate()}
        >
          {creating ? (
            <ActivityIndicator size="small" color={theme.colors.accentForeground} />
          ) : (
            <Icon name="Send" size={14} color={theme.colors.accentForeground} />
          )}
          <Text style={styles.submitText}>
            {creating ? t("create.creating") : t("secondOpinion.submit")}
          </Text>
        </Pressable>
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
