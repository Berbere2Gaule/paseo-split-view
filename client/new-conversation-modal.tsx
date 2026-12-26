import type { PluginProjectSnapshot, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { PluginHostProps, ProjectRef, WorkspaceRef } from "@getpaseo/plugin/client";
import {
  useAgents,
  usePaseo,
  useProject,
  useProjects,
  useWorkspace,
  useWorkspaces,
} from "@getpaseo/plugin/client";
import { Icon, Modal, ProjectIcon } from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  canChooseIsolation,
  projectWorkspaceInput,
  type ProjectIsolation,
} from "../shared/settings";
import { createFormStyles } from "./form-styles";
import type { Translate } from "./i18n";
import { Pill } from "./picker-controls";
import { ProviderModelFields, rememberProviderChoice, useProviderChoice } from "./provider-choice";
import { fold, useHostInfo } from "./status";
import {
  ActionButton,
  HINT_ICON,
  LINE_ICON,
  pressable,
  RADIUS,
  SearchField,
  textSize,
  titleSize,
} from "./ui";

type Theme = PluginHostProps["theme"];
type PaseoWorkspaceHandle = Awaited<
  ReturnType<ReturnType<ReturnType<typeof usePaseo>["projects"]["ref"]>["createWorkspace"]>
>;

const hasModal = typeof Modal === "function";
const hasProjectIcon = typeof ProjectIcon === "function";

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
const EMPTY_AGENT_QUERY = { where: () => false };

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
      style={pressable(theme, {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: RADIUS.box,
      }, selected)}
    >
      {hasProjectIcon ? (
        <ProjectIcon project={project.ref} size={16} displayName={title} />
      ) : (
        <Icon name="Folder" size={LINE_ICON} color={theme.colors.foregroundMuted} />
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text
          numberOfLines={1}
          style={{ color: theme.colors.foreground, fontSize: titleSize(theme) }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            ellipsizeMode="middle"
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: textSize(theme),
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="Check" size={LINE_ICON} color={theme.colors.accent} /> : null}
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
      style={pressable(theme, {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: RADIUS.box,
      }, selected)}
    >
      {hasProjectIcon && ws.project ? (
        <ProjectIcon project={ws.project} size={16} displayName={folder} />
      ) : (
        <Icon name="Folder" size={LINE_ICON} color={theme.colors.foregroundMuted} />
      )}
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={1}
            style={{
              flexShrink: 1,
              color: theme.colors.foreground,
              fontSize: titleSize(theme),
            }}
          >
            {folder}
          </Text>
          {badge ? (
            <Text
              style={{
                paddingHorizontal: 6,
                paddingVertical: 1,
                borderRadius: RADIUS.pill,
                backgroundColor: theme.colors.surface2,
                color: theme.colors.accent,
                fontSize: textSize(theme),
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
              fontSize: textSize(theme),
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="Check" size={LINE_ICON} color={theme.colors.accent} /> : null}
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
  onOpenNative,
  onCreated,
}: {
  onOpenChange(open: boolean): void;
  theme: Theme;
  t: Translate;
  defaultWorkspace?: DefaultWorkspaceHint | null;
  fromOtherPane?: boolean;
  currentHostId?: string;
  onOpenNative?(knownAgentKeys: ReadonlySet<string>): void;
  onCreated(created: CreatedConversation): void;
}) {
  const paseo = usePaseo();
  const { hosts, labels: hostLabels, multiHost } = useHostInfo();
  const [chosenDest, setChosenDest] = useState<Destination | null>(null);
  const [pickingDest, setPickingDest] = useState(false);
  const [query, setQuery] = useState("");
  const [isolation, setIsolation] = useState<ProjectIsolation>("directory");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const styles = useMemo(
    () => ({
      ...createFormStyles(theme),
      workspaceTitleRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
      },
      sameBadge: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: RADIUS.pill,
        backgroundColor: theme.colors.surface2,
        color: theme.colors.accent,
        fontSize: textSize(theme),
      },
      workspaceSubtitle: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
      },
      wsPickerBox: {
        marginTop: 8,
        borderRadius: RADIUS.box,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface0,
        padding: 6,
        gap: 6,
      },
      wsList: { maxHeight: 165 },
      sectionHeading: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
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
        borderRadius: RADIUS.box,
      },
      nativeRowText: {
        flex: 1,
        color: theme.colors.accent,
        fontSize: textSize(theme),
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

  const showIsolation =
    destinationReady && activeDest?.kind === "project" && canChooseIsolation(selectedProject?.kind);
  const isolationOptions: readonly { value: ProjectIsolation; label: string; icon: string }[] = [
    { value: "directory", label: t("create.isolationDirectory"), icon: "Folder" },
    { value: "worktree", label: t("create.isolationWorktree"), icon: "FolderGit2" },
  ];
  // Kept when starting the agent fails, so a retry does not leave a second workspace behind.
  const pendingWorkspace = useRef<{ key: string; handle: PaseoWorkspaceHandle } | null>(null);

  const clearCreateError = useCallback(() => setCreateError(null), []);
  const providerState = useProviderChoice({
    hostId: destinationReady ? selectedHostId : null,
    cwd: destinationReady ? selectedDir : null,
    currentHostId,
    onChange: clearCreateError,
  });
  const { choice, collapse: collapseModels } = providerState;

  const handleSelectWorkspace = useCallback((ref: WorkspaceRef) => {
    setChosenDest({ kind: "workspace", ref });
    setPickingDest(false);
    collapseModels();
    setQuery("");
    setCreateError(null);
  }, [collapseModels]);

  const handleSelectProject = useCallback((ref: ProjectRef) => {
    setChosenDest({ kind: "project", ref });
    setPickingDest(false);
    collapseModels();
    setQuery("");
    setCreateError(null);
  }, [collapseModels]);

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

  // Listed while the modal is open, to recognize the session the native screen creates.
  const tracksNative = Boolean(onOpenNative);
  const knownAgentsQuery = useMemo(
    () =>
      tracksNative && onlineHostIds.length > 0 ? { hosts: onlineHostIds } : EMPTY_AGENT_QUERY,
    [tracksNative, onlineHostIds],
  );
  const knownAgents = useAgents(knownAgentsQuery);

  const handleOpenNativeNewWorkspace = useCallback(() => {
    if (!nativeProjectRef) return;
    onOpenChange(false);
    onOpenNative?.(new Set(knownAgents.map((ref) => ref.key)));
    paseo.projects.ref(nativeProjectRef).open();
  }, [nativeProjectRef, onOpenChange, onOpenNative, knownAgents, paseo]);

  const handleCreate = useCallback(async () => {
    if (!destinationReady || !choice || creating || pickingDest) return;
    setCreating(true);
    setCreateError(null);
    const config = { provider: `${choice.providerId}/${choice.modelId}` };
    try {
      if (activeDest?.kind === "workspace" && selectedWorkspace) {
        const created = await paseo.workspaces.ref(selectedWorkspace.ref).agents.create({ config });
        rememberProviderChoice(choice);
        onOpenChange(false);
        onCreated({
          agentId: created.id,
          hostId: selectedWorkspace.hostId,
          workspaceId: selectedWorkspace.id,
        });
        return;
      }
      if (activeDest?.kind === "project" && selectedProject) {
        const input = projectWorkspaceInput(
          { id: selectedProject.ref.id, rootPath: selectedProject.rootPath, kind: selectedProject.kind },
          isolation,
        );
        const pendingKey = `${selectedProject.ref.key}:${input ? "worktree" : "directory"}`;
        const wsHandle =
          pendingWorkspace.current?.key === pendingKey
            ? pendingWorkspace.current.handle
            : await paseo.projects.ref(selectedProject.ref).createWorkspace(input);
        pendingWorkspace.current = { key: pendingKey, handle: wsHandle };
        const created = await wsHandle.agents.create({ config });
        rememberProviderChoice(choice);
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
    choice,
    creating,
    pickingDest,
    activeDest,
    selectedWorkspace,
    selectedProject,
    isolation,
    paseo,
    onOpenChange,
    onCreated,
  ]);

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
    destinationReady && choice && !creating && !pickingDest,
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
                <Icon name="Folder" size={LINE_ICON} color={theme.colors.foregroundMuted} />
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
                <ActionButton
                  small
                  variant="secondary"
                  label={pickingDest ? t("common.close") : t("create.changeWorkspace")}
                  theme={theme}
                  onPress={() => setPickingDest((open) => !open)}
                />
              ) : null}
            </View>

            {/* No visible title: on a phone, one more titled section would push the button off the sheet. */}
            {showIsolation && !pickingDest ? (
              <View
                role="radiogroup"
                aria-label={t("create.isolation")}
                style={[styles.pills, { marginTop: 8 }]}
              >
                {isolationOptions.map((option) => {
                  const active = isolation === option.value;
                  return (
                    <Pill
                      key={option.value}
                      role="radio"
                      label={option.label}
                      active={active}
                      icon={
                        <Icon
                          name={option.icon}
                          size={LINE_ICON}
                          color={active ? theme.colors.foreground : theme.colors.foregroundMuted}
                        />
                      }
                      theme={theme}
                      onPress={() => {
                        setIsolation(option.value);
                        clearCreateError();
                      }}
                    />
                  );
                })}
              </View>
            ) : null}

            {pickingDest ? (
              <View style={styles.wsPickerBox}>
                <SearchField
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t("create.searchFolders")}
                  clearLabel={t("picker.clearSearch")}
                  theme={theme}
                />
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
                  <>
                    <View style={{ height: 1, backgroundColor: theme.colors.border }} />
                    <Pressable
                      accessibilityRole="button"
                      style={pressable(theme, styles.nativeRow)}
                      onPress={handleOpenNativeNewWorkspace}
                    >
                      <Icon name="FolderPlus" size={LINE_ICON} color={theme.colors.accent} />
                      <Text style={styles.nativeRowText}>{t("create.openNativeNewWorkspace")}</Text>
                      <Icon name="SquareArrowOutUpRight" size={HINT_ICON} color={theme.colors.accent} />
                    </Pressable>
                  </>
                ) : null}
              </View>
            ) : null}
          </View>

          <ProviderModelFields state={providerState} hostId={selectedHostId} theme={theme} t={t} />

          <View style={styles.footer}>
            {createError ? <Text style={styles.errorText}>{createError}</Text> : null}

            <ActionButton
              icon="Plus"
              label={creating ? t("create.creating") : t("create.submit")}
              busy={creating}
              disabled={!canSubmit}
              theme={theme}
              onPress={() => void handleCreate()}
            />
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
  onOpenNative,
  onCreated,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  theme: Theme;
  t: Translate;
  defaultWorkspace?: DefaultWorkspaceHint | null;
  fromOtherPane?: boolean;
  currentHostId?: string;
  onOpenNative?(knownAgentKeys: ReadonlySet<string>): void;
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
        onOpenNative={onOpenNative}
        onCreated={onCreated}
      />
    </Modal>
  );
});
