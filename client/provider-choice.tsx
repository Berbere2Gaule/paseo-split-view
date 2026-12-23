import type { PluginHostProps } from "@getpaseo/plugin/client";
import { getPaseoClient, usePaseo } from "@getpaseo/plugin/client";
import { Icon, ProviderIcon } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { createFormStyles } from "./form-styles";
import type { Translate } from "./i18n";
import {
  resolveSelectableProviders,
  type ProviderChoice,
  type ResolvedModel,
  type ResolvedProvider,
} from "./store";

type Theme = PluginHostProps["theme"];

const hasProviderIcon = typeof ProviderIcon === "function";

let lastProviderId: string | null = null;
const lastModelByProvider = new Map<string, string>();

/** Remembers a choice for this app session, so the next new conversation starts from it. */
export function rememberProviderChoice(choice: ProviderChoice) {
  lastProviderId = choice.providerId;
  lastModelByProvider.set(choice.providerId, choice.modelId);
}

const modelsOf = (provider: ResolvedProvider): readonly ResolvedModel[] => [
  ...provider.primaryModels,
  ...provider.extraModels,
];

function ChoicePill({
  label,
  active,
  icon,
  theme,
  onPress,
}: {
  label: string;
  active: boolean;
  icon?: ReactNode;
  theme: Theme;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? theme.colors.accent : theme.colors.border,
        backgroundColor: active ? theme.colors.surface2 : theme.colors.surface0,
        maxWidth: "100%",
      }}
    >
      {icon ?? null}
      <Text
        style={{
          color: active ? theme.colors.foreground : theme.colors.foregroundMuted,
          fontSize: theme.fontSize?.sm ?? 13,
          flexShrink: 1,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Loads the providers ready for a folder and tracks the chosen provider and model.
 * `hostId` and `cwd` stay null until the destination is known. Keep `defaultChoice` and `onChange`
 * stable between renders.
 */
export function useProviderChoice({
  hostId,
  cwd,
  currentHostId,
  defaultChoice,
  onChange,
}: {
  hostId: string | null;
  cwd: string | null;
  currentHostId?: string;
  /** Preselects a choice until the user makes one. Defaults to the last one used. */
  defaultChoice?(providers: readonly ResolvedProvider[]): ProviderChoice | null;
  /** The destination, provider, or model changed: a previous error no longer applies. */
  onChange?(): void;
}) {
  const paseo = usePaseo();
  const [providers, setProviders] = useState<readonly ResolvedProvider[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [chosenProviderId, setChosenProviderId] = useState<string | null>(null);
  const [chosenModelId, setChosenModelId] = useState<string | null>(null);
  const [pickingModel, setPickingModel] = useState(false);
  const [showAllModels, setShowAllModels] = useState(false);

  useEffect(() => {
    if (!hostId || !cwd) {
      setProviders([]);
      setLoading(false);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    onChange?.();

    const load = async () => {
      try {
        const client =
          hostId === currentHostId
            ? paseo
            : typeof getPaseoClient === "function"
              ? getPaseoClient(hostId)
              : paseo;
        const snap = await client.providers.snapshot({ cwd });
        if (cancelled) return;
        setProviders(resolveSelectableProviders(snap.entries));

        if (snap.entries.some((entry) => entry.status === "loading")) {
          const readySnap = await client.providers.waitForReady({ cwd, timeoutMs: 15_000 });
          if (cancelled) return;
          setProviders(resolveSelectableProviders(readySnap.entries));
        }
        if (!cancelled) setLoading(false);
      } catch (cause) {
        if (cancelled) return;
        setProviders([]);
        setLoadError(cause instanceof Error ? cause.message : String(cause));
        setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [hostId, cwd, currentHostId, paseo, onChange]);

  const preselected = useMemo(() => defaultChoice?.(providers) ?? null, [defaultChoice, providers]);

  const selectedProvider = useMemo(() => {
    const preferred = chosenProviderId ?? preselected?.providerId ?? lastProviderId;
    return providers.find((provider) => provider.id === preferred) ?? providers[0] ?? null;
  }, [providers, chosenProviderId, preselected]);

  const selectedModelId = useMemo(() => {
    if (!selectedProvider) return null;
    const preferred =
      chosenModelId ??
      (preselected?.providerId === selectedProvider.id
        ? preselected.modelId
        : lastModelByProvider.get(selectedProvider.id)) ??
      null;
    if (preferred && modelsOf(selectedProvider).some((model) => model.id === preferred)) {
      return preferred;
    }
    return selectedProvider.defaultModelId;
  }, [selectedProvider, chosenModelId, preselected]);

  const collapse = useCallback(() => {
    setPickingModel(false);
    setShowAllModels(false);
  }, []);

  const selectProvider = useCallback(
    (provider: ResolvedProvider) => {
      setChosenProviderId(provider.id);
      setChosenModelId(lastModelByProvider.get(provider.id) ?? provider.defaultModelId);
      collapse();
      onChange?.();
    },
    [collapse, onChange],
  );

  const selectModel = useCallback(
    (modelId: string) => {
      setChosenModelId(modelId);
      setPickingModel(false);
      onChange?.();
    },
    [onChange],
  );

  const choice = useMemo<ProviderChoice | null>(
    () =>
      selectedProvider && selectedModelId
        ? { providerId: selectedProvider.id, modelId: selectedModelId }
        : null,
    [selectedProvider, selectedModelId],
  );

  return {
    /** The provider and model to create with, or null while none is available. */
    choice,
    providers,
    loading,
    loadError,
    selectedProvider,
    selectedModelId,
    pickingModel,
    showAllModels,
    collapse,
    selectProvider,
    selectModel,
    setPickingModel,
    setShowAllModels,
  };
}

export type ProviderChoiceState = ReturnType<typeof useProviderChoice>;

/** Provider pills and the collapsed model card. */
export function ProviderModelFields({
  state,
  hostId,
  theme,
  t,
}: {
  state: ProviderChoiceState;
  hostId: string | null;
  theme: Theme;
  t: Translate;
}) {
  const styles = useMemo(() => createFormStyles(theme), [theme]);
  const {
    providers,
    loading,
    loadError,
    selectedProvider,
    selectedModelId,
    pickingModel,
    showAllModels,
  } = state;

  const selectedModelLabel = useMemo(() => {
    if (!selectedProvider || !selectedModelId) return null;
    return (
      modelsOf(selectedProvider).find((model) => model.id === selectedModelId)?.label ??
      selectedModelId
    );
  }, [selectedProvider, selectedModelId]);

  const displayedModels = useMemo(() => {
    if (!selectedProvider) return [];
    if (showAllModels) return modelsOf(selectedProvider);
    if (
      selectedModelId &&
      !selectedProvider.primaryModels.some((model) => model.id === selectedModelId)
    ) {
      const extraMatch = selectedProvider.extraModels.find((model) => model.id === selectedModelId);
      if (extraMatch) return [extraMatch, ...selectedProvider.primaryModels];
    }
    return selectedProvider.primaryModels;
  }, [selectedProvider, showAllModels, selectedModelId]);

  return (
    <>
      <View style={styles.group}>
        <Text style={styles.fieldLabel}>{t("create.provider")}</Text>
        {loading && providers.length === 0 ? (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={theme.colors.foregroundMuted} />
            <Text style={styles.muted}>{t("create.loadingProviders")}</Text>
          </View>
        ) : providers.length === 0 ? (
          <Text style={styles.muted}>{loadError ?? t("create.noProviders")}</Text>
        ) : (
          <View style={styles.pills}>
            {providers.map((provider) => {
              const active = selectedProvider?.id === provider.id;
              return (
                <ChoicePill
                  key={provider.id}
                  label={provider.label}
                  active={active}
                  icon={
                    hasProviderIcon ? (
                      <ProviderIcon
                        provider={provider.id}
                        hostId={hostId ?? undefined}
                        size={14}
                        color={active ? theme.colors.foreground : theme.colors.foregroundMuted}
                      />
                    ) : undefined
                  }
                  theme={theme}
                  onPress={() => state.selectProvider(provider)}
                />
              );
            })}
          </View>
        )}
      </View>

      {selectedProvider && displayedModels.length > 0 ? (
        <View style={styles.group}>
          <Text style={styles.fieldLabel}>{t("create.model")}</Text>
          <View style={styles.workspaceCard}>
            <Icon name="Sparkles" size={15} color={theme.colors.foregroundMuted} />
            <View style={styles.workspaceBody}>
              <Text style={styles.workspaceTitle} numberOfLines={1}>
                {selectedModelLabel}
              </Text>
            </View>
            {modelsOf(selectedProvider).length > 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={pickingModel ? t("common.close") : t("create.changeModel")}
                style={styles.changeBtn}
                onPress={() => state.setPickingModel((open) => !open)}
              >
                <Text style={styles.changeBtnText}>
                  {pickingModel ? t("common.close") : t("create.changeModel")}
                </Text>
              </Pressable>
            ) : null}
          </View>
          {pickingModel ? (
            <View style={{ marginTop: 8 }}>
              <View style={styles.pills}>
                {displayedModels.map((model) => (
                  <ChoicePill
                    key={model.id}
                    label={model.label}
                    active={selectedModelId === model.id}
                    theme={theme}
                    onPress={() => state.selectModel(model.id)}
                  />
                ))}
              </View>
              {selectedProvider.extraModels.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  style={styles.moreBtn}
                  onPress={() => state.setShowAllModels((value) => !value)}
                >
                  <Text style={styles.moreBtnText}>
                    {showAllModels
                      ? t("create.showFewerModels")
                      : t("create.showMoreModels", { count: selectedProvider.extraModels.length })}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </>
  );
}
