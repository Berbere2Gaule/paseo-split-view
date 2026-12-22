import type { PluginProjectSnapshot, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { PluginHostProps, ProjectRef, WorkspaceRef } from "@getpaseo/plugin/client";
import {
  getPaseoClient,
  usePaseo,
  useProject,
  useProjects,
  useWorkspace,
  useWorkspaces,
} from "@getpaseo/plugin/client";
import {
  Icon,
  Modal,
  ProjectIcon,
  ProviderIcon,
  TextInput as HostTextInput,
} from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput as NativeTextInput,
  View,
} from "react-native";
import type { Translate } from "./i18n";
import { fold, useHostInfo } from "./status";
import { resolveSelectableProviders, type ResolvedProvider } from "./store";

type Theme = PluginHostProps["theme"];

const hasModal = typeof Modal === "function";
const hasProviderIcon = typeof ProviderIcon === "function";
const hasProjectIcon = typeof ProjectIcon === "function";
const Input = HostTextInput ?? NativeTextInput;

export const canCreateConversation = hasModal;

export interface DefaultWorkspaceHint {
  readonly workspaceId: string;
  readonly hostId: string;
}

export interface CreatedConversation {
  readonly agentId: string;
  readonly hostId: string;
  readonly workspaceId: string | null;
}

type Destination =
  | { readonly kind: "workspace"; readonly ref: WorkspaceRef }
  | { readonly kind: "project"; readonly ref: ProjectRef };

const EMPTY_WORKSPACE_QUERY = { where: () => false };
const EMPTY_PROJECT_QUERY = { where: () => false };

const compareWorkspaceRecency = (a: PluginWorkspaceSnapshot, b: PluginWorkspaceSnapshot) =>
  (b.lastPromptAt ?? b.createdAt ?? "").localeCompare(a.lastPromptAt ?? a.createdAt ?? "");

const compareProjects = (a: PluginProjectSnapshot, b: PluginProjectSnapshot) =>
  a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" }) ||
  a.rootPath.localeCompare(b.rootPath);

function selectWorkspaceCreateInfo(ws: PluginWorkspaceSnapshot) {
  return {
    ref: ws.ref,
    id: ws.id,
    hostId: ws.hostId,
    title: ws.title,
    name: ws.name,
    project: ws.project,
    projectDisplayName: ws.projectDisplayName,
    directory: ws.directory,
  };
}

function selectProjectCreateInfo(project: PluginProjectSnapshot) {
  return {
    ref: project.ref,
    hostId: project.hostId,
    displayName: project.displayName,
    rootPath: project.rootPath,
    kind: project.kind,
  };
}

type ProjectCreateInfo = ReturnType<typeof selectProjectCreateInfo>;

function ProjectSnapshotBridge({
  projectRef,
  onChange,
}: {
  projectRef: ProjectRef;
  onChange(snapshot: ProjectCreateInfo | null): void;
}) {
  const snapshot = useProject(projectRef, selectProjectCreateInfo);
  useEffect(() => {
    onChange(snapshot);
  }, [snapshot, onChange]);
  return null;
}

function folderNameOf(directory: string | null | undefined): string | null {
  if (!directory) return null;
  const trimmed = directory.trim();
  if (!trimmed) return null;
  // Preserve Windows drive roots like "C:\".
  if (/^[A-Za-z]:\\?$/.test(trimmed)) return trimmed.endsWith("\\") ? trimmed : `${trimmed}\\`;
  const normalized = trimmed.replace(/[\\/]+$/, "");
  if (!normalized) return trimmed;
  const parts = normalized.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? normalized;
}

function shortenPath(directory: string | null | undefined): string | null {
  if (!directory) return null;
  const trimmed = directory.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 44) return trimmed;
  const sep = trimmed.includes("\\") ? "\\" : "/";
  const parts = trimmed.split(/[\\/]/).filter(Boolean);
  if (parts.length <= 3) return trimmed;
  return `${parts[0]}${sep}…${sep}${parts[parts.length - 2]}${sep}${parts[parts.length - 1]}`;
}

let lastProviderId: string | null = null;
const lastModelByProvider = new Map<string, string>();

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

const ProjectOptionRow = memo(function ProjectOptionRow({
  projectRef,
  selected,
  hostLabel,
  multiHost,
  theme,
  onSelect,
}: {
  projectRef: ProjectRef;
  selected: boolean;
  hostLabel: string;
  multiHost: boolean;
  theme: Theme;
  onSelect(ref: ProjectRef): void;
}) {
  const project = useProject(projectRef, selectProjectCreateInfo);
  const press = useCallback(() => onSelect(projectRef), [onSelect, projectRef]);
  if (!project) return null;
  const title = project.displayName.trim() || folderNameOf(project.rootPath) || project.rootPath;
  const subtitle = [multiHost ? hostLabel : null, shortenPath(project.rootPath)]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={press}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: selected ? theme.colors.surface2 : "transparent",
      }}
    >
      {hasProjectIcon ? (
        <ProjectIcon project={project.ref} size={16} displayName={title} />
      ) : (
        <Icon name="Folder" size={15} color={theme.colors.foregroundMuted} />
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text
          numberOfLines={1}
          style={{ color: theme.colors.foreground, fontSize: theme.fontSize?.sm ?? 13 }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            ellipsizeMode="middle"
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="Check" size={14} color={theme.colors.accent} /> : null}
    </Pressable>
  );
});

const WorkspaceOptionRow = memo(function WorkspaceOptionRow({
  wsRef,
  selected,
  badge,
  hostLabel,
  multiHost,
  theme,
  onSelect,
}: {
  wsRef: WorkspaceRef;
  selected: boolean;
  badge?: string | null;
  hostLabel: string;
  multiHost: boolean;
  theme: Theme;
  onSelect(ref: WorkspaceRef): void;
}) {
  const ws = useWorkspace(wsRef, selectWorkspaceCreateInfo);
  const press = useCallback(() => onSelect(wsRef), [onSelect, wsRef]);
  if (!ws) return null;
  const folder = ws.projectDisplayName?.trim() || folderNameOf(ws.directory) || ws.name;
  const subtitle = [multiHost ? hostLabel : null, shortenPath(ws.directory)]
    .filter(Boolean)
    .join(" · ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={press}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: selected ? theme.colors.surface2 : "transparent",
      }}
    >
      {hasProjectIcon && ws.project ? (
        <ProjectIcon project={ws.project} size={16} displayName={folder} />
      ) : (
        <Icon name="Folder" size={15} color={theme.colors.foregroundMuted} />
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={1}
            style={{
              flexShrink: 1,
              color: theme.colors.foreground,
              fontSize: theme.fontSize?.sm ?? 13,
            }}
          >
            {folder}
          </Text>
          {badge ? (
            <Text
              style={{
                paddingHorizontal: 6,
                paddingVertical: 1,
                borderRadius: 4,
                backgroundColor: theme.colors.surface2,
                color: theme.colors.accent,
                fontSize: Math.max(10, (theme.fontSize?.sm ?? 12) - 1),
              }}
            >
              {badge}
            </Text>
          ) : null}
        </View>
        {subtitle ? (
          <Text
            numberOfLines={1}
            ellipsizeMode="middle"
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="Check" size={14} color={theme.colors.accent} /> : null}
    </Pressable>
  );
});

function NewConversationModalBody({
  onOpenChange,
  theme,
  t,
  defaultWorkspace,
  fromOtherPane,
  currentHostId,
  onCreated,
}: {
  onOpenChange(open: boolean): void;
  theme: Theme;
  t: Translate;
  defaultWorkspace?: DefaultWorkspaceHint | null;
  fromOtherPane?: boolean;
  currentHostId?: string;
  onCreated(created: CreatedConversation): void;
}) {
  const paseo = usePaseo();
  const { hosts, labels: hostLabels, multiHost } = useHostInfo();
  const [chosenDest, setChosenDest] = useState<Destination | null>(null);
  const [pickingDest, setPickingDest] = useState(false);
  const [query, setQuery] = useState("");
  const [providers, setProviders] = useState<readonly ResolvedProvider[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [chosenProviderId, setChosenProviderId] = useState<string | null>(null);
  const [chosenModelId, setChosenModelId] = useState<string | null>(null);
  const [pickingModel, setPickingModel] = useState(false);
  const [showAllModels, setShowAllModels] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const styles = useMemo(
    () => ({
      footer: {
        paddingTop: 12,
        borderTopWidth: 1,
        borderColor: theme.colors.border,
      },
      group: { marginBottom: 14 },
      fieldLabel: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
        marginBottom: 6,
      },
      workspaceCard: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 10,
        paddingHorizontal: 11,
        paddingVertical: 9,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      workspaceBody: { flex: 1, minWidth: 0, gap: 2 },
      workspaceTitleRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
      },
      workspaceTitle: {
        flexShrink: 1,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.base ?? 14,
      },
      sameBadge: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 4,
        backgroundColor: theme.colors.surface2,
        color: theme.colors.accent,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
      },
      workspaceSubtitle: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 12,
      },
      changeBtn: {
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface0,
      },
      changeBtnText: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 12,
      },
      wsPickerBox: {
        marginTop: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface0,
        padding: 6,
        gap: 6,
      },
      wsSearchRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: 8,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      wsSearchInput: {
        flex: 1,
        minWidth: 0,
        paddingVertical: 6,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
      },
      wsList: { maxHeight: 165 },
      sectionHeading: {
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
        paddingHorizontal: 10,
        paddingTop: 6,
        paddingBottom: 2,
      },
      nativeRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 9,
        marginTop: 4,
        borderTopWidth: 1,
        borderColor: theme.colors.border,
      },
      nativeRowText: {
        flex: 1,
        color: theme.colors.accent,
        fontSize: theme.fontSize?.sm ?? 13,
      },
      pills: {
        flexDirection: "row" as const,
        flexWrap: "wrap" as const,
        gap: 6,
      },
      statusRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingVertical: 6,
      },
      muted: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 13,
        flexShrink: 1,
      },
      moreBtn: {
        alignSelf: "flex-start" as const,
        marginTop: 6,
        paddingVertical: 4,
        paddingHorizontal: 2,
      },
      moreBtnText: {
        color: theme.colors.accent,
        fontSize: theme.fontSize?.sm ?? 12,
      },
      errorText: {
        color: theme.colors.statusDanger,
        fontSize: theme.fontSize?.sm ?? 12,
        marginBottom: 10,
      },
      submitBtn: {
        marginTop: 4,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 8,
        backgroundColor: theme.colors.accent,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 6,
      },
      submitBtnDisabled: { opacity: 0.5 },
      submitText: {
        color: theme.colors.accentForeground,
        fontSize: theme.fontSize?.sm ?? 13,
        flexShrink: 1,
        textAlign: "center" as const,
      },
    }),
    [theme],
  );

  const onlineHostIds = useMemo(
    () => hosts.filter((h) => h.status === "online").map((h) => h.serverId),
    [hosts],
  );

  const allProjectsQuery = useMemo(
    () =>
      onlineHostIds.length > 0
        ? { hosts: onlineHostIds, orderBy: compareProjects }
        : EMPTY_PROJECT_QUERY,
    [onlineHostIds],
  );
  const allProjects = useProjects(allProjectsQuery);

  const allWorkspacesQuery = useMemo(
    () =>
      onlineHostIds.length > 0
        ? {
            hosts: onlineHostIds,
            where: (ws: PluginWorkspaceSnapshot) => !ws.background && !ws.archivingAt,
            orderBy: compareWorkspaceRecency,
          }
        : EMPTY_WORKSPACE_QUERY,
    [onlineHostIds],
  );
  const allWorkspaces = useWorkspaces(allWorkspacesQuery);

  const standaloneWorkspacesQuery = useMemo(
    () =>
      onlineHostIds.length > 0
        ? {
            hosts: onlineHostIds,
            where: (ws: PluginWorkspaceSnapshot) =>
              !ws.background && !ws.archivingAt && ws.project === null,
            orderBy: compareWorkspaceRecency,
          }
        : EMPTY_WORKSPACE_QUERY,
    [onlineHostIds],
  );
  const standaloneWorkspaces = useWorkspaces(standaloneWorkspacesQuery);

  const needle = fold(query.trim());
  const filteredProjectsQuery = useMemo(() => {
    if (!pickingDest || !needle || onlineHostIds.length === 0) return EMPTY_PROJECT_QUERY;
    return {
      hosts: onlineHostIds,
      where: (project: PluginProjectSnapshot) => {
        const hostLabel = hostLabels.get(project.hostId) ?? project.hostId;
        return (
          fold(project.displayName).includes(needle) ||
          fold(project.rootPath).includes(needle) ||
          fold(hostLabel).includes(needle)
        );
      },
      orderBy: compareProjects,
    };
  }, [pickingDest, needle, onlineHostIds, hostLabels]);
  const filteredProjects = useProjects(filteredProjectsQuery);
  const visibleProjects = needle ? filteredProjects : allProjects;

  const filteredStandaloneQuery = useMemo(() => {
    if (!pickingDest || !needle || onlineHostIds.length === 0) return EMPTY_WORKSPACE_QUERY;
    return {
      hosts: onlineHostIds,
      where: (ws: PluginWorkspaceSnapshot) => {
        if (ws.background || ws.archivingAt || ws.project !== null) return false;
        const hostLabel = hostLabels.get(ws.hostId) ?? ws.hostId;
        return (
          fold(ws.directory).includes(needle) ||
          fold(ws.name).includes(needle) ||
          fold(ws.title).includes(needle) ||
          fold(hostLabel).includes(needle)
        );
      },
      orderBy: compareWorkspaceRecency,
    };
  }, [pickingDest, needle, onlineHostIds, hostLabels]);
  const filteredStandalone = useWorkspaces(filteredStandaloneQuery);
  const visibleStandalone = needle ? filteredStandalone : standaloneWorkspaces;

  const defaultWsRef = useMemo(() => {
    if (!defaultWorkspace) return null;
    return (
      allWorkspaces.find(
        (ws) => ws.hostId === defaultWorkspace.hostId && ws.id === defaultWorkspace.workspaceId,
      ) ?? null
    );
  }, [allWorkspaces, defaultWorkspace]);

  const initialDest = useMemo<Destination | null>(() => {
    if (defaultWsRef) return { kind: "workspace", ref: defaultWsRef };
    if (allProjects[0]) return { kind: "project", ref: allProjects[0] };
    if (allWorkspaces[0]) return { kind: "workspace", ref: allWorkspaces[0] };
    return null;
  }, [defaultWsRef, allProjects, allWorkspaces]);

  // Keep an explicit user selection pinned: never silently switch to another folder if it drops offline.
  const activeDest = chosenDest ?? initialDest;
  const chosenStillAvailable = useMemo(() => {
    if (!chosenDest) return true;
    if (chosenDest.kind === "project") {
      return allProjects.some((ref) => ref.key === chosenDest.ref.key);
    }
    return allWorkspaces.some((ref) => ref.key === chosenDest.ref.key);
  }, [chosenDest, allProjects, allWorkspaces]);

  const selectedWorkspace = useWorkspace(
    activeDest?.kind === "workspace" ? activeDest.ref : "",
    selectWorkspaceCreateInfo,
  );
  const [bridgedProject, setBridgedProject] = useState<ProjectCreateInfo | null>(null);
  const activeProjectRef = activeDest?.kind === "project" ? activeDest.ref : null;
  const selectedProject =
    activeProjectRef && bridgedProject?.ref.key === activeProjectRef.key ? bridgedProject : null;
  const defaultWorkspaceSnap = useWorkspace(defaultWsRef ?? "", selectWorkspaceCreateInfo);

  const destinationReady =
    chosenStillAvailable &&
    ((activeDest?.kind === "workspace" && Boolean(selectedWorkspace)) ||
      (activeDest?.kind === "project" && Boolean(selectedProject)));

  const isSameAsOtherPane = Boolean(
    fromOtherPane &&
      defaultWsRef &&
      activeDest?.kind === "workspace" &&
      activeDest.ref.key === defaultWsRef.key,
  );

  const selectedHostId =
    activeDest?.kind === "workspace"
      ? (selectedWorkspace?.hostId ?? null)
      : activeDest?.kind === "project"
        ? (selectedProject?.hostId ?? null)
        : null;
  const selectedDir =
    activeDest?.kind === "workspace"
      ? (selectedWorkspace?.directory ?? null)
      : activeDest?.kind === "project"
        ? (selectedProject?.rootPath ?? null)
        : null;

  useEffect(() => {
    if (!destinationReady || !selectedHostId || !selectedDir) {
      setProviders([]);
      setLoadingProviders(false);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setLoadingProviders(true);
    setLoadError(null);
    setCreateError(null);

    const load = async () => {
      try {
        const client =
          selectedHostId === currentHostId
            ? paseo
            : typeof getPaseoClient === "function"
              ? getPaseoClient(selectedHostId)
              : paseo;
        const snap = await client.providers.snapshot({ cwd: selectedDir });
        if (cancelled) return;
        const immediate = resolveSelectableProviders(snap.entries);
        setProviders(immediate);

        if (snap.entries.some((entry) => entry.status === "loading")) {
          const readySnap = await client.providers.waitForReady({
            cwd: selectedDir,
            timeoutMs: 15_000,
          });
          if (cancelled) return;
          setProviders(resolveSelectableProviders(readySnap.entries));
        }
        if (!cancelled) setLoadingProviders(false);
      } catch (cause) {
        if (cancelled) return;
        setProviders([]);
        setLoadError(cause instanceof Error ? cause.message : String(cause));
        setLoadingProviders(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [destinationReady, selectedHostId, selectedDir, currentHostId, paseo]);

  const selectedProvider = useMemo(() => {
    if (providers.length === 0) return null;
    const preferred = chosenProviderId ?? lastProviderId;
    if (preferred) {
      const match = providers.find((p) => p.id === preferred);
      if (match) return match;
    }
    return providers[0];
  }, [providers, chosenProviderId]);

  const selectedModelId = useMemo(() => {
    if (!selectedProvider) return null;
    const allModels = [...selectedProvider.primaryModels, ...selectedProvider.extraModels];
    const preferred = chosenModelId ?? lastModelByProvider.get(selectedProvider.id) ?? null;
    if (preferred && allModels.some((m) => m.id === preferred)) return preferred;
    return selectedProvider.defaultModelId;
  }, [selectedProvider, chosenModelId]);

  const handleSelectWorkspace = useCallback((ref: WorkspaceRef) => {
    setChosenDest({ kind: "workspace", ref });
    setPickingDest(false);
    setPickingModel(false);
    setQuery("");
    setShowAllModels(false);
    setCreateError(null);
  }, []);

  const handleSelectProject = useCallback((ref: ProjectRef) => {
    setChosenDest({ kind: "project", ref });
    setPickingDest(false);
    setPickingModel(false);
    setQuery("");
    setShowAllModels(false);
    setCreateError(null);
  }, []);

  const handleSelectProvider = useCallback((provider: ResolvedProvider) => {
    setChosenProviderId(provider.id);
    setChosenModelId(lastModelByProvider.get(provider.id) ?? provider.defaultModelId);
    setPickingModel(false);
    setShowAllModels(false);
    setCreateError(null);
  }, []);

  // Delegate "browse host folders / create a brand-new workspace" to Paseo's native New Workspace screen.
  const nativeProjectRef = useMemo<ProjectRef | null>(() => {
    if (activeDest?.kind === "project" && selectedProject) return selectedProject.ref;
    if (selectedWorkspace?.project) return selectedWorkspace.project;
    if (selectedHostId) {
      const sameHostProject = allProjects.find((p) => p.hostId === selectedHostId);
      if (sameHostProject) return sameHostProject;
    }
    return allProjects[0] ?? null;
  }, [activeDest, selectedProject, selectedWorkspace, selectedHostId, allProjects]);

  const handleOpenNativeNewWorkspace = useCallback(() => {
    if (!nativeProjectRef) return;
    onOpenChange(false);
    paseo.projects.ref(nativeProjectRef).open();
  }, [nativeProjectRef, onOpenChange, paseo]);

  const handleCreate = useCallback(async () => {
    if (!destinationReady || !selectedProvider || !selectedModelId || creating || pickingDest) return;
    setCreating(true);
    setCreateError(null);
    const config = { provider: `${selectedProvider.id}/${selectedModelId}` };
    try {
      if (activeDest?.kind === "workspace" && selectedWorkspace) {
        const created = await paseo.workspaces.ref(selectedWorkspace.ref).agents.create({ config });
        lastProviderId = selectedProvider.id;
        lastModelByProvider.set(selectedProvider.id, selectedModelId);
        onOpenChange(false);
        onCreated({
          agentId: created.id,
          hostId: selectedWorkspace.hostId,
          workspaceId: selectedWorkspace.id,
        });
        return;
      }
      if (activeDest?.kind === "project" && selectedProject) {
        const wsHandle = await paseo.projects.ref(selectedProject.ref).createWorkspace();
        const created = await wsHandle.agents.create({ config });
        lastProviderId = selectedProvider.id;
        lastModelByProvider.set(selectedProvider.id, selectedModelId);
        onOpenChange(false);
        onCreated({
          agentId: created.id,
          hostId: selectedProject.hostId,
          workspaceId: wsHandle.id,
        });
      }
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : String(cause));
      setCreating(false);
    }
  }, [
    destinationReady,
    selectedProvider,
    selectedModelId,
    creating,
    pickingDest,
    activeDest,
    selectedWorkspace,
    selectedProject,
    paseo,
    onOpenChange,
    onCreated,
  ]);

  const selectedModelLabel = useMemo(() => {
    if (!selectedProvider || !selectedModelId) return null;
    const all = [...selectedProvider.primaryModels, ...selectedProvider.extraModels];
    return all.find((m) => m.id === selectedModelId)?.label ?? selectedModelId;
  }, [selectedProvider, selectedModelId]);

  const displayedModels = useMemo(() => {
    if (!selectedProvider) return [];
    if (showAllModels) {
      return [...selectedProvider.primaryModels, ...selectedProvider.extraModels];
    }
    if (
      selectedModelId &&
      !selectedProvider.primaryModels.some((m) => m.id === selectedModelId)
    ) {
      const extraMatch = selectedProvider.extraModels.find((m) => m.id === selectedModelId);
      if (extraMatch) return [extraMatch, ...selectedProvider.primaryModels];
    }
    return selectedProvider.primaryModels;
  }, [selectedProvider, showAllModels, selectedModelId]);

  const selectedFolderTitle =
    activeDest?.kind === "project"
      ? (selectedProject?.displayName.trim() ||
          folderNameOf(selectedProject?.rootPath) ||
          null)
      : (selectedWorkspace?.projectDisplayName?.trim() ||
          folderNameOf(selectedWorkspace?.directory) ||
          selectedWorkspace?.name ||
          null);

  const selectedProjectRefForIcon =
    activeDest?.kind === "project"
      ? (selectedProject?.ref ?? null)
      : (selectedWorkspace?.project ?? null);

  const selectedHostLabel = selectedHostId ? (hostLabels.get(selectedHostId) ?? selectedHostId) : null;
  const selectedSubtitle = [multiHost ? selectedHostLabel : null, shortenPath(selectedDir)]
    .filter(Boolean)
    .join(" · ");

  const defaultMatchesNeedle = useMemo(() => {
    if (!defaultWsRef || !defaultWorkspaceSnap) return false;
    if (!needle) return true;
    const hostLabel = hostLabels.get(defaultWorkspaceSnap.hostId) ?? defaultWorkspaceSnap.hostId;
    return (
      fold(defaultWorkspaceSnap.projectDisplayName).includes(needle) ||
      fold(defaultWorkspaceSnap.directory).includes(needle) ||
      fold(defaultWorkspaceSnap.name).includes(needle) ||
      fold(hostLabel).includes(needle)
    );
  }, [defaultWsRef, defaultWorkspaceSnap, needle, hostLabels]);

  const hasChoices =
    allProjects.length > 0 || standaloneWorkspaces.length > 0 || Boolean(defaultWsRef);
  const canOpenPicker =
    allProjects.length + standaloneWorkspaces.length + (defaultWsRef ? 1 : 0) > 1 ||
    Boolean(nativeProjectRef);

  const canSubmit = Boolean(
    destinationReady && selectedProvider && selectedModelId && !creating && !pickingDest,
  );

  return (
    <Modal.Content>
      {activeProjectRef ? (
        <ProjectSnapshotBridge projectRef={activeProjectRef} onChange={setBridgedProject} />
      ) : null}
      {!hasChoices ? (
        <Text style={styles.muted}>{t("create.noWorkspaces")}</Text>
      ) : (
        <>
          <View style={styles.group}>
            <Text style={styles.fieldLabel}>{t("create.folder")}</Text>
            <View style={styles.workspaceCard}>
              {hasProjectIcon && selectedProjectRefForIcon ? (
                <ProjectIcon
                  project={selectedProjectRefForIcon}
                  size={18}
                  displayName={selectedFolderTitle ?? undefined}
                />
              ) : (
                <Icon name="Folder" size={16} color={theme.colors.foregroundMuted} />
              )}
              <View style={styles.workspaceBody}>
                <View style={styles.workspaceTitleRow}>
                  <Text style={styles.workspaceTitle} numberOfLines={1}>
                    {destinationReady
                      ? selectedFolderTitle
                      : t("create.destinationUnavailable")}
                  </Text>
                  {destinationReady && isSameAsOtherPane ? (
                    <Text style={styles.sameBadge}>{t("create.sameWorkspaceBadge")}</Text>
                  ) : null}
                  {destinationReady && activeDest?.kind === "project" ? (
                    <Text style={styles.sameBadge}>{t("create.newWorkspaceBadge")}</Text>
                  ) : null}
                </View>
                {destinationReady && selectedSubtitle ? (
                  <Text style={styles.workspaceSubtitle} numberOfLines={1} ellipsizeMode="middle">
                    {selectedSubtitle}
                  </Text>
                ) : null}
              </View>
              {canOpenPicker ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    pickingDest ? t("common.close") : t("create.changeWorkspace")
                  }
                  style={styles.changeBtn}
                  onPress={() => setPickingDest((open) => !open)}
                >
                  <Text style={styles.changeBtnText}>
                    {pickingDest ? t("common.close") : t("create.changeWorkspace")}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {pickingDest ? (
              <View style={styles.wsPickerBox}>
                <View style={styles.wsSearchRow}>
                  <Icon name="Search" size={13} color={theme.colors.foregroundMuted} />
                  <Input
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t("create.searchFolders")}
                    placeholderTextColor={theme.colors.foregroundMuted}
                    autoCorrect={false}
                    autoCapitalize="none"
                    style={styles.wsSearchInput}
                  />
                  {query ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("picker.clearSearch")}
                      onPress={() => setQuery("")}
                    >
                      <Icon name="X" size={13} color={theme.colors.foregroundMuted} />
                    </Pressable>
                  ) : null}
                </View>
                <ScrollView
                  style={styles.wsList}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                >
                  {defaultWsRef &&
                  defaultMatchesNeedle &&
                  !(
                    activeDest?.kind === "workspace" &&
                    activeDest.ref.key === defaultWsRef.key
                  ) ? (
                    <WorkspaceOptionRow
                      wsRef={defaultWsRef}
                      selected={false}
                      badge={fromOtherPane ? t("create.sameWorkspaceBadge") : null}
                      hostLabel={hostLabels.get(defaultWsRef.hostId) ?? defaultWsRef.hostId}
                      multiHost={multiHost}
                      theme={theme}
                      onSelect={handleSelectWorkspace}
                    />
                  ) : null}

                  {visibleProjects.length > 0 ? (
                    <>
                      <Text style={styles.sectionHeading}>{t("create.projectsSection")}</Text>
                      {visibleProjects.map((projectRef) => (
                        <ProjectOptionRow
                          key={projectRef.key}
                          projectRef={projectRef}
                          selected={
                            activeDest?.kind === "project" && activeDest.ref.key === projectRef.key
                          }
                          hostLabel={hostLabels.get(projectRef.hostId) ?? projectRef.hostId}
                          multiHost={multiHost}
                          theme={theme}
                          onSelect={handleSelectProject}
                        />
                      ))}
                    </>
                  ) : null}

                  {visibleStandalone.length > 0 ? (
                    <>
                      <Text style={styles.sectionHeading}>{t("create.standaloneSection")}</Text>
                      {visibleStandalone.map((wsRef) => {
                        if (defaultWsRef && wsRef.key === defaultWsRef.key) return null;
                        return (
                          <WorkspaceOptionRow
                            key={wsRef.key}
                            wsRef={wsRef}
                            selected={
                              activeDest?.kind === "workspace" && activeDest.ref.key === wsRef.key
                            }
                            hostLabel={hostLabels.get(wsRef.hostId) ?? wsRef.hostId}
                            multiHost={multiHost}
                            theme={theme}
                            onSelect={handleSelectWorkspace}
                          />
                        );
                      })}
                    </>
                  ) : null}

                  {!defaultMatchesNeedle &&
                  visibleProjects.length === 0 &&
                  visibleStandalone.length === 0 ? (
                    <Text style={[styles.muted, { padding: 8 }]}>{t("create.emptyFolders")}</Text>
                  ) : null}
                </ScrollView>

                {nativeProjectRef ? (
                  <Pressable
                    accessibilityRole="button"
                    style={styles.nativeRow}
                    onPress={handleOpenNativeNewWorkspace}
                  >
                    <Icon name="FolderPlus" size={14} color={theme.colors.accent} />
                    <Text style={styles.nativeRowText}>{t("create.openNativeNewWorkspace")}</Text>
                    <Icon name="SquareArrowOutUpRight" size={13} color={theme.colors.accent} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.group}>
            <Text style={styles.fieldLabel}>{t("create.provider")}</Text>
            {loadingProviders && providers.length === 0 ? (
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
                            hostId={selectedHostId ?? undefined}
                            size={14}
                            color={active ? theme.colors.foreground : theme.colors.foregroundMuted}
                          />
                        ) : undefined
                      }
                      theme={theme}
                      onPress={() => handleSelectProvider(provider)}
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
                    {selectedModelLabel ?? selectedModelId}
                  </Text>
                </View>
                {selectedProvider.primaryModels.length + selectedProvider.extraModels.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      pickingModel ? t("common.close") : t("create.changeModel")
                    }
                    style={styles.changeBtn}
                    onPress={() => setPickingModel((open) => !open)}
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
                        onPress={() => {
                          setChosenModelId(model.id);
                          setPickingModel(false);
                          setCreateError(null);
                        }}
                      />
                    ))}
                  </View>
                  {selectedProvider.extraModels.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      style={styles.moreBtn}
                      onPress={() => setShowAllModels((value) => !value)}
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
                <Icon name="Plus" size={15} color={theme.colors.accentForeground} />
              )}
              <Text style={styles.submitText}>
                {creating ? t("create.creating") : t("create.submit")}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </Modal.Content>
  );
}

export const NewConversationModal = memo(function NewConversationModal({
  open,
  onOpenChange,
  theme,
  t,
  defaultWorkspace,
  fromOtherPane,
  currentHostId,
  onCreated,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  theme: Theme;
  t: Translate;
  defaultWorkspace?: DefaultWorkspaceHint | null;
  fromOtherPane?: boolean;
  currentHostId?: string;
  onCreated(created: CreatedConversation): void;
}) {
  if (!hasModal || !open) return null;
  return (
    <Modal
      open
      onOpenChange={onOpenChange}
      title={t("create.modalTitle")}
      icon={<Icon name="MessageSquarePlus" size={16} color={theme.colors.foreground} />}
    >
      <NewConversationModalBody
        onOpenChange={onOpenChange}
        theme={theme}
        t={t}
        defaultWorkspace={defaultWorkspace}
        fromOtherPane={fromOtherPane}
        currentHostId={currentHostId}
        onCreated={onCreated}
      />
    </Modal>
  );
});
