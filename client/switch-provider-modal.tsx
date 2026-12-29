import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { PluginHostProps } from "@getpaseo/plugin/client";
import { useAgent, usePaseo, useWorkspace } from "@getpaseo/plugin/client";
import { Icon, Modal, useToast } from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { createFormStyles } from "./form-styles";
import type { Translate } from "./i18n";
import { ProviderModelFields, useProviderChoice } from "./provider-choice";
import { selectSlotAgent, useAgentRef } from "./status";
import {
  formatProviderName,
  pickSecondOpinionChoice,
  targetHostId,
  type AgentTarget,
  type ResolvedProvider,
} from "./store";
import { ActionButton, textSize } from "./ui";

type Theme = PluginHostProps["theme"];

const hasModal = typeof Modal === "function";
const hasUseToast = typeof useToast === "function";

export const canSwitchProvider = hasModal;

export interface SwitchProviderRequest {
  readonly target: AgentTarget;
}

const selectWorkspaceFolder = (workspace: PluginWorkspaceSnapshot) => ({
  directory: workspace.directory,
});

function useOptionalToast() {
  return hasUseToast ? useToast() : null;
}

function SwitchProviderModalBody({
  request,
  currentHostId,
  compact,
  theme,
  t,
  onClose,
}: {
  request: SwitchProviderRequest;
  currentHostId: string;
  compact: boolean;
  theme: Theme;
  t: Translate;
  onClose(): void;
}) {
  const paseo = usePaseo();
  const toast = useOptionalToast();
  const hostId = targetHostId(request.target, currentHostId);
  const agentRef = useAgentRef(hostId, request.target.agentId);
  const agent = useAgent(agentRef ?? "", selectSlotAgent);
  const workspace = useWorkspace(agent ? agent.workspace : "", selectWorkspaceFolder);

  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const currentProvider = agent?.provider ?? null;
  const currentModel = agent?.model ?? null;

  const clearError = useCallback(() => setSwitchError(null), []);
  const defaultChoice = useCallback(
    (providers: readonly ResolvedProvider[]) =>
      pickSecondOpinionChoice(
        providers,
        { provider: currentProvider, model: currentModel },
        null,
      ),
    [currentProvider, currentModel],
  );
  const providerState = useProviderChoice({
    hostId: workspace ? hostId : null,
    cwd: workspace?.directory ?? null,
    currentHostId,
    defaultChoice,
    onChange: clearError,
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
      blocked: {
        color: theme.colors.statusWarning,
        fontSize: textSize(theme),
        marginBottom: compact ? 8 : 12,
      },
    };
  }, [theme, compact]);

  const waitingPermission = Boolean(
    agent && (agent.hasPendingPermissions || (agent.requiresAttention && agent.attentionReason === "permission")),
  );
  const isRunning = agent?.status === "running" || agent?.status === "initializing";
  const sameSelection = Boolean(
    choice &&
      currentProvider &&
      choice.providerId === currentProvider &&
      (!currentModel || choice.modelId === currentModel),
  );
  const canSubmit = Boolean(
    agentRef &&
      agent &&
      choice &&
      !waitingPermission &&
      !isRunning &&
      !sameSelection &&
      !switching,
  );

  const handleSwitch = useCallback(async () => {
    if (!canSubmit || !agentRef || !choice) return;
    setSwitching(true);
    setSwitchError(null);
    try {
      await paseo.agents.ref(agentRef).switchProvider({
        provider: choice.providerId,
        model: choice.modelId,
      });
      toast?.show(
        t("switchProvider.switchedToast", { provider: formatProviderName(choice.providerId) }),
        {
          variant: "success",
        },
      );
      onClose();
    } catch (cause) {
      setSwitchError(cause instanceof Error ? cause.message : String(cause));
      setSwitching(false);
    }
  }, [canSubmit, agentRef, choice, paseo, toast, t, onClose]);

  return (
    <Modal.Content>
      <Text style={styles.hint}>{t("switchProvider.hint")}</Text>

      {waitingPermission ? (
        <Text style={styles.blocked}>{t("switchProvider.permissionBlocked")}</Text>
      ) : isRunning ? (
        <Text style={styles.blocked}>{t("switchProvider.runningBlocked")}</Text>
      ) : null}

      <ProviderModelFields state={providerState} hostId={hostId} theme={theme} t={t} />

      <View style={styles.footer}>
        {switchError ? <Text style={styles.errorText}>{switchError}</Text> : null}
        <ActionButton
          icon="ArrowLeftRight"
          label={switching ? t("switchProvider.switching") : t("switchProvider.submit")}
          busy={switching}
          disabled={!canSubmit}
          theme={theme}
          onPress={() => void handleSwitch()}
        />
      </View>
    </Modal.Content>
  );
}

/** Moves an existing conversation to another provider/model without sending a prompt (Paseo 0.23+). */
export const SwitchProviderModal = memo(function SwitchProviderModal({
  request,
  currentHostId,
  compact,
  theme,
  t,
  onClose,
}: {
  request: SwitchProviderRequest | null;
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
      title={t("switchProvider.modalTitle")}
      icon={<Icon name="ArrowLeftRight" size={16} color={theme.colors.foreground} />}
    >
      <SwitchProviderModalBody
        request={request}
        currentHostId={currentHostId}
        compact={compact}
        theme={theme}
        t={t}
        onClose={onClose}
      />
    </Modal>
  );
});
