import type { PluginAgentSnapshot, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { AgentRef, Group, PluginHostProps, ProjectRef } from "@getpaseo/plugin/client";
import { useAgent, useAgents, useProjects, useWorkspace, useWorkspaces } from "@getpaseo/plugin/client";
import {
  FlatList as HostFlatList,
  Icon,
  ProjectIcon,
  ProviderIcon,
  TextInput as HostTextInput,
} from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useMemo, useState } from "react";
import {
  FlatList as NativeFlatList,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput as NativeTextInput,
  View,
} from "react-native";
import { ACTION_HIT_SLOP } from "./divider";
import { useSplitTranslation, type Translate } from "./i18n";
import {
  canCreateConversation,
  NewConversationModal,
  type DefaultWorkspaceHint,
} from "./new-conversation-modal";
import {
  countActiveFilters,
  countSessionFilters,
  DEFAULT_FILTER_STATE,
  PickerFiltersModal,
  type PickerFilterState,
  type ProviderFilterOption,
} from "./picker-filters";
import {
  fold,
  formatConversationLabels,
  relativeTime,
  selectAgentDisplay,
  selectWorkspaceDisplay,
  statusText,
  toneColor,
  toneOf,
  useHostInfo,
  workspaceLabelOf,
  type SidebarHostStyle,
} from "./status";
import {
  buildProjectLabels,
  compareAgentUrgency,
  formatProviderName,
  OTHER_PROJECT_KEY,
  periodCutoffMs,
  resetPickerPrefs,
  setGroupsCollapsed,
  setPickerPrefs,
  sortPickerGroups,
  sortProjectOptions,
  toggleCollapseGroup,
  togglePinProject,
  useCollapsedGroups,
  usePickerPrefs,
  usePinnedProjects,
  type ProjectGroupEntry,
} from "./store";

type Theme = PluginHostProps["theme"];

const List = typeof HostFlatList === "function" ? HostFlatList : NativeFlatList;
const Input = HostTextInput ?? NativeTextInput;
const hasProviderIcon = typeof ProviderIcon === "function";
const hasProjectIcon = typeof ProjectIcon === "function";

const ORDER_RECENT = ["lastActivityAt", "desc"] as const;
const ORDER_URGENCY = compareAgentUrgency;
const EMPTY_WORKSPACE_QUERY = { where: () => false };
const EMPTY_WORKSPACE_GROUP_QUERY = {
  where: () => false,
  groupBy: () => "__empty__",
};
const EMPTY_PROJECT_QUERY = { where: () => false };
const EMPTY_AGENT_GROUP_QUERY = {
  where: () => false,
  groupBy: () => "__empty__",
};
const isVisibleAgent = (agent: PluginAgentSnapshot) => !agent.background;
const isPinnedWorkspace = (ws: PluginWorkspaceSnapshot) => ws.pinnedAt !== null;
const groupAgentByProvider = (agent: PluginAgentSnapshot) => agent.provider;
const groupAgentByWorkspace = (agent: PluginAgentSnapshot) => agent.workspace.key;

export interface PickedConversation {
  agentId: string;
  hostId: string;
  workspaceId: string | null;
}

type ListItem =
  | {
      readonly kind: "header";
      readonly key: string;
      readonly groupKey: string;
      readonly collapseKey: string;
      readonly title: string;
      readonly count: number;
      readonly collapsed: boolean;
      readonly pinnable: boolean;
      readonly pinned: boolean;
      readonly projectRef?: ProjectRef | null;
      readonly hostId?: string | null;
    }
  | { readonly kind: "agent"; readonly key: string; readonly agentRef: AgentRef; readonly isFirst: boolean };

function keyOfItem(item: ListItem): string {
  return item.key;
}

function isGroupList(
  value: readonly Group<AgentRef>[] | readonly AgentRef[],
): value is readonly Group<AgentRef>[] {
  return value.length > 0 && "items" in value[0];
}

function useStyles(theme: Theme, compact: boolean) {
  return useMemo(
    () => ({
      root: { flex: 1, minWidth: 0, minHeight: 0 },
      toolbar: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        marginHorizontal: compact ? 8 : 12,
        marginTop: compact ? 8 : 12,
        marginBottom: 4,
      },
      searchRow: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingHorizontal: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      search: {
        flex: 1,
        minWidth: 0,
        paddingVertical: 8,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.base ?? 14,
      },
      filterBtn: {
        width: 36,
        height: 36,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      },
      filterBtnActive: {
        borderColor: theme.colors.accent,
        backgroundColor: theme.colors.surface2,
      },
      filterBadge: {
        position: "absolute" as const,
        top: 5,
        right: 5,
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: theme.colors.accent,
      },
      chipsWrap: {
        flexGrow: 0,
        marginTop: 4,
        marginBottom: 2,
      },
      chipsRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: compact ? 8 : 12,
        paddingVertical: 2,
      },
      activeChip: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.accent,
        backgroundColor: theme.colors.surface2,
        maxWidth: 260,
      },
      activeChipText: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 12,
      },
      activeChipTextTruncate: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 12,
        flexShrink: 1,
      },
      resetChip: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface0,
      },
      resetChipText: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 12,
      },
      list: { flex: 1, minWidth: 0, minHeight: 0 },
      content: { padding: compact ? 8 : 12, gap: 2 },
      sectionHeader: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 4,
        paddingHorizontal: 6,
        paddingTop: 10,
        paddingBottom: 2,
      },
      sectionHeaderMain: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: 4,
        paddingVertical: 4,
        borderRadius: 6,
      },
      sectionTitle: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 12,
        flex: 1,
        minWidth: 0,
      },
      sectionCount: {
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(10, (theme.fontSize?.sm ?? 12) - 1),
        opacity: 0.7,
        flexShrink: 0,
      },
      sectionPinBtn: {
        padding: 5,
        borderRadius: 6,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      },
      sectionPinMuted: {
        opacity: 0.45,
      },
      row: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: compact ? 12 : 9,
        borderRadius: 8,
      },
      rowFirst: { backgroundColor: theme.colors.surface1 },
      rowBody: { flex: 1, minWidth: 0, gap: 2 },
      titleLine: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
      title: {
        flexShrink: 1,
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.base ?? 14,
      },
      detailLine: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 4,
      },
      detail: {
        flexShrink: 1,
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 12,
      },
      preview: {
        color: theme.colors.foregroundMuted,
        fontSize: Math.max(11, (theme.fontSize?.sm ?? 12) - 1),
        opacity: 0.78,
      },
      dot: { width: 8, height: 8, borderRadius: 4 },
      mark: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 4,
        backgroundColor: theme.colors.surface2,
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 11,
        overflow: "hidden" as const,
      },
      hint: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 12,
        padding: 12,
      },
    }),
    [theme, compact],
  );
}

type Styles = ReturnType<typeof useStyles>;

const ConversationRow = memo(function ConversationRow({
  agentRef,
  first,
  mark,
  hostLabel,
  hostStyle,
  sharedWorkspaceKeys,
  showHost,
  showProject,
  showPreview,
  showTimestamps,
  theme,
  styles,
  locale,
  t,
  onPick,
}: {
  agentRef: AgentRef;
  first: boolean;
  mark: string | undefined;
  hostLabel: string | null;
  hostStyle: SidebarHostStyle | null;
  sharedWorkspaceKeys: ReadonlySet<string>;
  showHost: boolean;
  showProject: boolean;
  showPreview: boolean;
  showTimestamps: boolean;
  theme: Theme;
  styles: Styles;
  locale: string;
  t: Translate;
  onPick(picked: PickedConversation): void;
}) {
  const agent = useAgent(agentRef, selectAgentDisplay);
  const workspace = useWorkspace(agent ? agent.workspace : "", selectWorkspaceDisplay);
  const press = useCallback(() => {
    if (agent) {
      onPick({
        agentId: agent.id,
        hostId: agent.hostId,
        workspaceId: agent.workspaceId || null,
      });
    }
  }, [agent, onPick]);
  if (!agent) return null;

  const sharedWorkspace = sharedWorkspaceKeys.has(agent.workspace.key);
  const labels = formatConversationLabels({
    agent,
    workspace,
    hostLabel,
    multiHost: showHost,
    preferAgentTitle: sharedWorkspace,
    fallbackTitle: t("common.untitled"),
  });
  const details = [
    agent.parentAgentId ? t("common.subagent") : null,
    agent.parentAgentId && agent.model ? agent.model : null,
    labels.workspaceTitle ?? (showProject ? labels.project : null),
    labels.workspaceTitle && showProject && labels.project && labels.project !== labels.workspaceTitle
      ? labels.project
      : null,
    labels.host,
    statusText(agent, t),
    showTimestamps ? relativeTime(agent.lastActivityAt, t, locale) : null,
  ].filter(Boolean);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[labels.primary, ...details, showPreview ? labels.agentTitle : null]
        .filter(Boolean)
        .join(", ")}
      style={first ? [styles.row, styles.rowFirst] : styles.row}
      onPress={press}
    >
      <View style={[styles.dot, { backgroundColor: toneColor(theme, toneOf(agent)) }]} />
      <View style={styles.rowBody}>
        <View style={styles.titleLine}>
          {hasProviderIcon ? (
            <ProviderIcon
              provider={agent.provider}
              hostId={agent.hostId}
              size={13}
              color={theme.colors.foregroundMuted}
            />
          ) : null}
          <Text
            style={styles.title}
            numberOfLines={1}
            ellipsizeMode={agent.parentAgentId ? "middle" : "tail"}
          >
            {labels.primary}
          </Text>
          {mark ? <Text style={styles.mark}>{mark}</Text> : null}
        </View>
        {details.length > 0 ? (
          labels.host && hostStyle ? (
            <View style={styles.detailLine}>
              <Icon name={hostStyle.icon} size={11} color={hostStyle.color} />
              <Text style={styles.detail} numberOfLines={1}>
                {details.join(" · ")}
              </Text>
            </View>
          ) : (
            <Text style={styles.detail} numberOfLines={1}>
              {details.join(" · ")}
            </Text>
          )
        ) : null}
        {showPreview && labels.agentTitle ? (
          <Text style={styles.preview} numberOfLines={1}>
            {labels.agentTitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

/**
 * Every conversation across connected hosts and workspaces, with Paseo-style search,
 * device/workspace/status filtering, and persisted grouping/sorting/density controls.
 */
export const ConversationPicker = memo(function ConversationPicker({
  theme,
  layout,
  marks,
  defaultWorkspace,
  fromOtherPane,
  currentHostId,
  onOpenPairs,
  hasPinnedPairs = false,
  onOpenNative,
  onPick,
}: Pick<PluginHostProps, "theme" | "layout"> & {
  /** A short label for conversations already shown somewhere, keyed by `${hostId}:${agentId}`. */
  marks?: Readonly<Record<string, string>>;
  /** Workspace pre-selected in the "New conversation" modal (e.g. the opposite pane's workspace). */
  defaultWorkspace?: DefaultWorkspaceHint | null;
  /** True when `defaultWorkspace` comes from the opposite split pane. */
  fromOtherPane?: boolean;
  /** Host ID of this plugin installation. */
  currentHostId?: string;
  /** Opens the saved/pinned pairs modal when pairs are not already shown inline. */
  onOpenPairs?(): void;
  /** Highlights the Pairs toolbar button when at least one pair is pinned. */
  hasPinnedPairs?: boolean;
  /** The user leaves for Paseo's native creation screen; receives the agents that already exist. */
  onOpenNative?(knownAgentKeys: ReadonlySet<string>): void;
  onPick(picked: PickedConversation): void;
}) {
  const styles = useStyles(theme, layout.compact);
  const { locale, t } = useSplitTranslation();
  const { hosts, labels: hostLabels, styles: hostStyles, multiHost } = useHostInfo();
  const prefs = usePickerPrefs();
  const pinnedProjects = usePinnedProjects();
  const collapsedGroups = useCollapsedGroups();
  const pinnedProjectSet = useMemo(() => new Set(pinnedProjects), [pinnedProjects]);
  const collapsedGroupSet = useMemo(() => new Set(collapsedGroups), [collapsedGroups]);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<PickerFilterState>(DEFAULT_FILTER_STATE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const needle = fold(query.trim());

  const activeHostFilter =
    filters.hostId && hosts.some((h) => h.serverId === filters.hostId) ? filters.hostId : null;
  const hostFilterList = useMemo(
    () => (activeHostFilter ? [activeHostFilter] : undefined),
    [activeHostFilter],
  );

  const effectiveGroupBy = prefs.groupBy === "host" && !multiHost ? "none" : prefs.groupBy;

  const workspaceDensityQuery = useMemo(
    () => ({
      hosts: hostFilterList,
      where: isVisibleAgent,
      orderBy: ORDER_RECENT,
      groupBy: groupAgentByWorkspace,
    }),
    [hostFilterList],
  );
  const workspaceDensityGroups = useAgents(workspaceDensityQuery);
  const { sharedWorkspaceKeys, activeWorkspaceKeys } = useMemo(() => {
    const shared = new Set<string>();
    const active = new Set<string>();
    for (const group of workspaceDensityGroups) {
      if (group.items.length > 0) active.add(group.key);
      if (group.items.length > 1) shared.add(group.key);
    }
    return { sharedWorkspaceKeys: shared, activeWorkspaceKeys: active };
  }, [workspaceDensityGroups]);

  const needWorkspaceLabels = prefs.sortBy === "title";
  const needProjects =
    filtersOpen || effectiveGroupBy === "project" || filters.project !== null;
  const needProviders = filtersOpen || filters.provider !== null;
  const needPinnedWorkspaces = filtersOpen || filters.pinnedOnly;
  const projectPillSort = effectiveGroupBy === "project" ? prefs.groupSortBy : prefs.sortBy;
  const needWorkspaceUrgency = filtersOpen && projectPillSort === "urgency";

  const workspaceUrgencyQuery = useMemo(
    () =>
      needWorkspaceUrgency
        ? {
            hosts: hostFilterList,
            where: isVisibleAgent,
            orderBy: ORDER_URGENCY,
            groupBy: groupAgentByWorkspace,
          }
        : EMPTY_AGENT_GROUP_QUERY,
    [needWorkspaceUrgency, hostFilterList],
  );
  const workspaceUrgencyGroups = useAgents(workspaceUrgencyQuery);

  const pinnedWorkspaceQuery = useMemo(
    () =>
      needPinnedWorkspaces
        ? { hosts: hostFilterList, where: isPinnedWorkspace }
        : EMPTY_WORKSPACE_QUERY,
    [needPinnedWorkspaces, hostFilterList],
  );
  const pinnedWorkspaces = useWorkspaces(pinnedWorkspaceQuery);
  const { pinnedWorkspaceKeys, hasPinnedConversation } = useMemo(() => {
    const keys = new Set<string>();
    let withAgent = false;
    for (const ref of pinnedWorkspaces) {
      keys.add(ref.key);
      if (!withAgent && activeWorkspaceKeys.has(ref.key)) withAgent = true;
    }
    return { pinnedWorkspaceKeys: keys, hasPinnedConversation: withAgent };
  }, [pinnedWorkspaces, activeWorkspaceKeys]);

  // Lazy workspace metadata queries: skipped on default mount so opening the picker stays instant.
  const groupWorkspaceByKey = useCallback(
    (ws: PluginWorkspaceSnapshot) => ({
      key: ws.ref.key,
      title: workspaceLabelOf(ws) ?? ws.name,
    }),
    [],
  );
  const workspaceLabelQuery = useMemo(
    () =>
      needWorkspaceLabels
        ? { hosts: hostFilterList, groupBy: groupWorkspaceByKey }
        : EMPTY_WORKSPACE_GROUP_QUERY,
    [needWorkspaceLabels, hostFilterList, groupWorkspaceByKey],
  );
  const workspaceGroups = useWorkspaces(workspaceLabelQuery);

  const otherLabel = t("filter.otherGroup");
  const groupWorkspaceByProject = useCallback(
    (ws: PluginWorkspaceSnapshot) => {
      const project = ws.projectDisplayName?.trim() || null;
      if (!project) return { key: OTHER_PROJECT_KEY, title: otherLabel };
      const key = ws.project?.key ?? `${ws.hostId}:${ws.projectId || project}`;
      return { key, title: project };
    },
    [otherLabel],
  );
  const projectGroupQuery = useMemo(
    () =>
      needProjects
        ? { hosts: hostFilterList, groupBy: groupWorkspaceByProject }
        : EMPTY_WORKSPACE_GROUP_QUERY,
    [needProjects, hostFilterList, groupWorkspaceByProject],
  );
  const projectGroups = useWorkspaces(projectGroupQuery);

  const projectRefQuery = useMemo(
    () => (effectiveGroupBy === "project" ? { hosts: hostFilterList } : EMPTY_PROJECT_QUERY),
    [effectiveGroupBy, hostFilterList],
  );
  const projectRefs = useProjects(projectRefQuery);
  const projectRefsByKey = useMemo(() => {
    const map = new Map<string, ProjectRef>();
    for (const ref of projectRefs) map.set(ref.key, ref);
    return map;
  }, [projectRefs]);

  const providerGroupQuery = useMemo(
    () =>
      needProviders
        ? { hosts: hostFilterList, where: isVisibleAgent, groupBy: groupAgentByProvider }
        : EMPTY_AGENT_GROUP_QUERY,
    [needProviders, hostFilterList],
  );
  const providerGroups = useAgents(providerGroupQuery);
  const providerOptions = useMemo<ProviderFilterOption[]>(() => {
    const options: ProviderFilterOption[] = [];
    for (const group of providerGroups) {
      if (!group.key || group.items.length === 0) continue;
      options.push({
        id: group.key,
        label: formatProviderName(group.key),
        hostId: group.items[0]?.hostId,
      });
    }
    options.sort((a, b) => a.label.localeCompare(b.label));
    return options;
  }, [providerGroups]);

  const activeProvider =
    filters.provider && (!needProviders || providerOptions.some((p) => p.id === filters.provider))
      ? filters.provider
      : null;

  const { projectOptions, projectLabels, workspaceLabels, workspaceProjects } = useMemo(() => {
    const labels = new Map<string, string>();
    for (const group of workspaceGroups) {
      const ref = group.items[0];
      if (!ref) continue;
      labels.set(group.key, group.title ?? ref.id);
    }

    const projects = new Map<string, string>();
    const entries: ProjectGroupEntry[] = [];
    for (const group of projectGroups) {
      const firstRef = group.items[0];
      if (!firstRef) continue;
      const projectKey = group.key;
      if (projectKey !== OTHER_PROJECT_KEY) {
        entries.push({
          key: projectKey,
          name: group.title ?? otherLabel,
          hostId: firstRef.hostId,
        });
      }
      for (const ref of group.items) projects.set(ref.key, projectKey);
    }
    const built = buildProjectLabels(entries, hostLabels);
    built.labels.set(OTHER_PROJECT_KEY, otherLabel);
    return {
      projectOptions: built.options,
      projectLabels: built.labels,
      workspaceLabels: labels,
      workspaceProjects: projects,
    };
  }, [workspaceGroups, projectGroups, hostLabels, otherLabel]);

  const projectOrderRank = useMemo(() => {
    const rank = new Map<string, number>();
    if (!needProjects) return rank;
    const source =
      projectPillSort === "urgency" ? workspaceUrgencyGroups : workspaceDensityGroups;
    let index = 0;
    for (const group of source) {
      const projectKey = workspaceProjects.get(group.key);
      if (!projectKey || projectKey === OTHER_PROJECT_KEY || rank.has(projectKey)) continue;
      rank.set(projectKey, index++);
    }
    return rank;
  }, [needProjects, projectPillSort, workspaceUrgencyGroups, workspaceDensityGroups, workspaceProjects]);

  const sortedProjectOptions = useMemo(
    () =>
      sortProjectOptions(projectOptions, {
        sortBy: projectPillSort,
        pinnedKeys: pinnedProjectSet,
        recencyRank: projectOrderRank,
      }),
    [projectOptions, projectPillSort, pinnedProjectSet, projectOrderRank],
  );

  const activeProject =
    filters.project && (!needProjects || projectLabels.has(filters.project))
      ? filters.project
      : null;

  const matchWorkspace = useCallback(
    (workspace: PluginWorkspaceSnapshot) => {
      if (!needle) return false;
      const hostLabel = hostLabels.get(workspace.hostId) ?? workspace.hostId;
      return (
        fold(workspace.title ?? "").includes(needle) ||
        fold(workspace.name).includes(needle) ||
        fold(workspace.projectDisplayName ?? "").includes(needle) ||
        fold(workspace.directory).includes(needle) ||
        fold(hostLabel).includes(needle)
      );
    },
    [needle, hostLabels],
  );
  const matchingWorkspaceQuery = useMemo(
    () => (needle ? { hosts: hostFilterList, where: matchWorkspace } : EMPTY_WORKSPACE_QUERY),
    [needle, hostFilterList, matchWorkspace],
  );
  const matchingWorkspaces = useWorkspaces(matchingWorkspaceQuery);
  const matchingWorkspaceKeys = useMemo(
    () => new Set(matchingWorkspaces.map((ref) => ref.key)),
    [matchingWorkspaces],
  );

  const periodCutoff = useMemo(
    () => periodCutoffMs(filters.period, Date.now()),
    [filters.period],
  );

  const where = useCallback(
    (agent: PluginAgentSnapshot) => {
      if (agent.background) return false;
      if (!prefs.showSubagents && agent.parentAgentId) return false;
      if (activeProject && workspaceProjects.get(agent.workspace.key) !== activeProject) return false;
      if (activeProvider && agent.provider !== activeProvider) return false;
      if (filters.pinnedOnly && !pinnedWorkspaceKeys.has(agent.workspace.key)) return false;
      if (periodCutoff !== null) {
        const time = Date.parse(agent.lastActivityAt);
        if (Number.isNaN(time) || time < periodCutoff) return false;
      }
      if (filters.status === "active") {
        const active =
          agent.status === "running" ||
          agent.status === "initializing" ||
          agent.requiresAttention;
        if (!active) return false;
      } else if (filters.status === "attention") {
        if (!agent.requiresAttention && agent.status !== "error") return false;
      }
      if (!needle) return true;
      const hostLabel = hostLabels.get(agent.hostId) ?? agent.hostId;
      return (
        matchingWorkspaceKeys.has(agent.workspace.key) ||
        fold(agent.title ?? "").includes(needle) ||
        fold(agent.cwd).includes(needle) ||
        fold(hostLabel).includes(needle)
      );
    },
    [
      prefs.showSubagents,
      activeProject,
      activeProvider,
      workspaceProjects,
      filters.pinnedOnly,
      pinnedWorkspaceKeys,
      periodCutoff,
      filters.status,
      needle,
      matchingWorkspaceKeys,
      hostLabels,
    ],
  );

  const orderBy = useMemo(() => {
    if (prefs.sortBy === "recent") return ORDER_RECENT;
    if (prefs.sortBy === "urgency") return ORDER_URGENCY;
    return (a: PluginAgentSnapshot, b: PluginAgentSnapshot) => {
      const labelA = workspaceLabels.get(a.workspace.key) ?? a.title ?? "";
      const labelB = workspaceLabels.get(b.workspace.key) ?? b.title ?? "";
      return labelA.localeCompare(labelB);
    };
  }, [prefs.sortBy, workspaceLabels]);

  const groupBy = useMemo(() => {
    if (effectiveGroupBy === "none") return undefined;
    if (effectiveGroupBy === "host") {
      return (agent: PluginAgentSnapshot) => ({
        key: agent.hostId,
        title: hostLabels.get(agent.hostId) ?? agent.hostId,
      });
    }
    return (agent: PluginAgentSnapshot) => {
      const projectKey = workspaceProjects.get(agent.workspace.key) ?? OTHER_PROJECT_KEY;
      return { key: projectKey, title: projectLabels.get(projectKey) ?? otherLabel };
    };
  }, [effectiveGroupBy, hostLabels, workspaceProjects, projectLabels, otherLabel]);

  const agentQuery = useMemo(
    () => ({ hosts: hostFilterList, where, orderBy, groupBy }),
    [hostFilterList, where, orderBy, groupBy],
  );
  const result = useAgents(agentQuery);

  // Only run a separate ordering query when group sort differs from conversation sort (and isn't A–Z).
  const needSeparateGroupOrder =
    effectiveGroupBy !== "none" &&
    prefs.groupSortBy !== "title" &&
    prefs.groupSortBy !== prefs.sortBy &&
    groupBy !== undefined;
  const groupOrderQuery = useMemo(
    () =>
      needSeparateGroupOrder
        ? {
            hosts: hostFilterList,
            where,
            orderBy: prefs.groupSortBy === "urgency" ? ORDER_URGENCY : ORDER_RECENT,
            groupBy,
          }
        : EMPTY_AGENT_GROUP_QUERY,
    [needSeparateGroupOrder, hostFilterList, where, prefs.groupSortBy, groupBy],
  );
  const groupOrderResult = useAgents(groupOrderQuery);
  const groupOrderRank = useMemo(() => {
    if (!needSeparateGroupOrder) return undefined;
    const rank = new Map<string, number>();
    for (let i = 0; i < groupOrderResult.length; i++) {
      rank.set(groupOrderResult[i].key, i);
    }
    return rank;
  }, [needSeparateGroupOrder, groupOrderResult]);

  const { items, firstRef, visibleCollapseKeys, allGroupsCollapsed } = useMemo(() => {
    const out: ListItem[] = [];
    let first: AgentRef | null = null;
    const collapseKeys: string[] = [];
    const forceExpanded = needle.length > 0;
    if (isGroupList(result)) {
      const sortedGroups = sortPickerGroups(result, {
        sortBy: prefs.groupSortBy,
        pinnedKeys: effectiveGroupBy === "project" ? pinnedProjectSet : undefined,
        orderRank: groupOrderRank,
      });
      for (const group of sortedGroups) {
        const collapseKey = `${effectiveGroupBy}:${group.key}`;
        collapseKeys.push(collapseKey);
        const collapsed = !forceExpanded && collapsedGroupSet.has(collapseKey);
        const pinnable = effectiveGroupBy === "project" && group.key !== OTHER_PROJECT_KEY;
        const pinned = pinnable && pinnedProjectSet.has(group.key);
        out.push({
          kind: "header",
          key: `hdr:${group.key}`,
          groupKey: group.key,
          collapseKey,
          title: group.title ?? group.key,
          count: group.items.length,
          collapsed,
          pinnable,
          pinned,
          projectRef:
            effectiveGroupBy === "project" ? (projectRefsByKey.get(group.key) ?? null) : null,
          hostId: effectiveGroupBy === "host" ? group.key : null,
        });
        if (!collapsed) {
          for (const ref of group.items) {
            const isFirst = first === null;
            if (isFirst) first = ref;
            out.push({ kind: "agent", key: ref.key, agentRef: ref, isFirst });
          }
        }
      }
    } else {
      for (const ref of result) {
        const isFirst = first === null;
        if (isFirst) first = ref;
        out.push({ kind: "agent", key: ref.key, agentRef: ref, isFirst });
      }
    }
    const allCollapsed =
      collapseKeys.length > 0 && collapseKeys.every((key) => collapsedGroupSet.has(key));
    return {
      items: out,
      firstRef: first,
      visibleCollapseKeys: collapseKeys,
      allGroupsCollapsed: allCollapsed,
    };
  }, [
    result,
    prefs.groupSortBy,
    groupOrderRank,
    effectiveGroupBy,
    pinnedProjectSet,
    collapsedGroupSet,
    needle,
    projectRefsByKey,
  ]);

  const toggleAllGroups = useCallback(() => {
    setGroupsCollapsed(visibleCollapseKeys, !allGroupsCollapsed);
  }, [visibleCollapseKeys, allGroupsCollapsed]);

  const firstWorkspaceId = useAgent(firstRef ?? "", (agent) => agent.workspaceId);
  const submit = useCallback(() => {
    if (firstRef) {
      onPick({
        agentId: firstRef.id,
        hostId: firstRef.hostId,
        workspaceId: firstWorkspaceId || null,
      });
    }
  }, [firstRef, firstWorkspaceId, onPick]);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTER_STATE);
  }, []);

  const resetDisplay = useCallback(() => {
    resetPickerPrefs();
  }, []);

  const resolvedFilters = useMemo<PickerFilterState>(
    () => ({
      ...filters,
      hostId: activeHostFilter,
      project: activeProject,
      provider: activeProvider,
    }),
    [filters, activeHostFilter, activeProject, activeProvider],
  );
  const activeFilterCount = countActiveFilters(resolvedFilters, prefs, multiHost);
  const sessionFilterCount = countSessionFilters(resolvedFilters, multiHost);
  const hasCustomSort =
    prefs.sortBy !== "recent" || (effectiveGroupBy !== "none" && prefs.groupSortBy !== "recent");
  const filterButtonHighlighted = activeFilterCount > 0 || hasCustomSort;

  const activeProviderOption = useMemo(
    () => (activeProvider ? providerOptions.find((p) => p.id === activeProvider) ?? null : null),
    [activeProvider, providerOptions],
  );

  const sortLabelOf = useCallback(
    (sort: typeof prefs.sortBy) =>
      sort === "urgency"
        ? t("filter.sortUrgency")
        : sort === "title"
          ? t("filter.sortTitle")
          : t("filter.sortRecent"),
    [t],
  );

  const activeChips = useMemo(() => {
    const chips: Array<{
      key: string;
      label: string;
      icon?: SidebarHostStyle | null;
      provider?: { readonly id: string; readonly hostId?: string } | null;
      truncate?: boolean;
      onClear(): void;
    }> = [];
    if (multiHost && activeHostFilter) {
      chips.push({
        key: "host",
        label: hostLabels.get(activeHostFilter) ?? activeHostFilter,
        icon: hostStyles.get(activeHostFilter) ?? null,
        truncate: true,
        onClear: () => setFilters((prev) => ({ ...prev, hostId: null, project: null })),
      });
    }
    if (activeProject) {
      chips.push({
        key: "project",
        label: projectLabels.get(activeProject) ?? activeProject,
        truncate: true,
        onClear: () => setFilters((prev) => ({ ...prev, project: null })),
      });
    }
    if (activeProvider) {
      chips.push({
        key: "provider",
        label: formatProviderName(activeProvider),
        provider: { id: activeProvider, hostId: activeProviderOption?.hostId },
        onClear: () => setFilters((prev) => ({ ...prev, provider: null })),
      });
    }
    if (filters.status !== "all") {
      chips.push({
        key: "status",
        label:
          filters.status === "active" ? t("filter.statusActive") : t("filter.statusAttention"),
        onClear: () => setFilters((prev) => ({ ...prev, status: "all" })),
      });
    }
    if (filters.pinnedOnly) {
      chips.push({
        key: "pinnedOnly",
        label: t("filter.pinnedOnly"),
        icon: { icon: "Pin", color: theme.colors.accent },
        onClear: () => setFilters((prev) => ({ ...prev, pinnedOnly: false })),
      });
    }
    if (filters.period !== "all") {
      const periodLabel =
        filters.period === "today"
          ? t("filter.periodToday")
          : filters.period === "week"
            ? t("filter.periodWeek")
            : t("filter.periodMonth");
      chips.push({
        key: "period",
        label: periodLabel,
        onClear: () => setFilters((prev) => ({ ...prev, period: "all" })),
      });
    }
    if (effectiveGroupBy !== "none" && prefs.groupSortBy !== "recent") {
      const chipKey =
        effectiveGroupBy === "host" ? "filter.hostSortChip" : "filter.projectSortChip";
      chips.push({
        key: "groupSort",
        label: t(chipKey, { label: sortLabelOf(prefs.groupSortBy) }),
        onClear: () => setPickerPrefs({ groupSortBy: "recent" }),
      });
    }
    if (prefs.sortBy !== "recent") {
      chips.push({
        key: "sort",
        label: t("filter.sortChip", { label: sortLabelOf(prefs.sortBy) }),
        onClear: () => setPickerPrefs({ sortBy: "recent" }),
      });
    }
    if (!prefs.showSubagents) {
      chips.push({
        key: "subagents",
        label: t("filter.hideSubagentsChip"),
        onClear: () => setPickerPrefs({ showSubagents: true }),
      });
    }
    return chips;
  }, [
    multiHost,
    activeHostFilter,
    activeProject,
    activeProvider,
    activeProviderOption,
    projectLabels,
    filters.status,
    filters.pinnedOnly,
    filters.period,
    effectiveGroupBy,
    prefs.groupSortBy,
    prefs.sortBy,
    prefs.showSubagents,
    hostLabels,
    hostStyles,
    theme.colors.accent,
    sortLabelOf,
    t,
  ]);

  const showHostInRows =
    multiHost && activeHostFilter === null && effectiveGroupBy !== "host";
  const showProjectInRows = activeProject === null && effectiveGroupBy !== "project";

  const renderItem = useCallback(
    ({ item }: { item: ListItem }) => {
      if (item.kind === "header") {
        const headerHostStyle = item.hostId ? (hostStyles.get(item.hostId) ?? null) : null;
        const collapseLabel = item.collapsed
          ? t("picker.expandGroupLabel", { group: item.title })
          : t("picker.collapseGroupLabel", { group: item.title });
        const pinLabel = item.pinned
          ? t("picker.unpinProjectLabel", { project: item.title })
          : t("picker.pinProjectLabel", { project: item.title });
        return (
          <View style={styles.sectionHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: !item.collapsed }}
              accessibilityLabel={collapseLabel}
              disabled={needle.length > 0}
              style={styles.sectionHeaderMain}
              onPress={() => toggleCollapseGroup(item.collapseKey)}
            >
              <Icon
                name={item.collapsed ? "ChevronRight" : "ChevronDown"}
                size={13}
                color={theme.colors.foregroundMuted}
              />
              {hasProjectIcon && item.projectRef ? (
                <ProjectIcon project={item.projectRef} size={15} displayName={item.title} />
              ) : headerHostStyle ? (
                <Icon name={headerHostStyle.icon} size={14} color={headerHostStyle.color} />
              ) : null}
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.sectionCount}>{item.count}</Text>
            </Pressable>
            {item.pinnable ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item.pinned }}
                accessibilityLabel={pinLabel}
                {...({ title: pinLabel } as object)}
                hitSlop={ACTION_HIT_SLOP}
                style={
                  item.pinned
                    ? styles.sectionPinBtn
                    : [styles.sectionPinBtn, styles.sectionPinMuted]
                }
                onPress={() => togglePinProject(item.groupKey)}
              >
                <Icon
                  name="Pin"
                  size={12}
                  color={item.pinned ? theme.colors.accent : theme.colors.foregroundMuted}
                />
              </Pressable>
            ) : null}
          </View>
        );
      }
      return (
        <ConversationRow
          agentRef={item.agentRef}
          first={item.isFirst && needle.length > 0}
          mark={marks?.[`${item.agentRef.hostId}:${item.agentRef.id}`]}
          hostLabel={hostLabels.get(item.agentRef.hostId) ?? item.agentRef.hostId}
          hostStyle={showHostInRows ? (hostStyles.get(item.agentRef.hostId) ?? null) : null}
          sharedWorkspaceKeys={sharedWorkspaceKeys}
          showHost={showHostInRows}
          showProject={showProjectInRows}
          showPreview={prefs.showPreview}
          showTimestamps={prefs.showTimestamps}
          theme={theme}
          styles={styles}
          locale={locale}
          t={t}
          onPick={onPick}
        />
      );
    },
    [
      styles,
      needle,
      marks,
      hostLabels,
      hostStyles,
      sharedWorkspaceKeys,
      showHostInRows,
      showProjectInRows,
      prefs.showPreview,
      prefs.showTimestamps,
      theme,
      locale,
      t,
      onPick,
    ],
  );

  const listEmpty = useMemo(
    () => (
      <Text style={styles.hint}>
        {needle || activeFilterCount > 0 ? t("picker.emptySearch") : t("picker.emptyList")}
      </Text>
    ),
    [styles.hint, needle, activeFilterCount, t],
  );

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <View style={styles.searchRow}>
          <Icon name="Search" size={14} color={theme.colors.foregroundMuted} />
          <Input
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submit}
            placeholder={t("picker.searchPlaceholder")}
            placeholderTextColor={theme.colors.foregroundMuted}
            autoFocus={Platform.OS === "web" && !layout.compact}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="go"
            accessibilityLabel={t("picker.searchLabel")}
            style={styles.search}
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("picker.clearSearch")}
              onPress={() => setQuery("")}
            >
              <Icon name="X" size={14} color={theme.colors.foregroundMuted} />
            </Pressable>
          ) : null}
        </View>
        {effectiveGroupBy !== "none" && visibleCollapseKeys.length > 1 && needle.length === 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              allGroupsCollapsed ? t("picker.expandAllGroups") : t("picker.collapseAllGroups")
            }
            {...({
              title: allGroupsCollapsed
                ? t("picker.expandAllGroups")
                : t("picker.collapseAllGroups"),
            } as object)}
            style={styles.filterBtn}
            onPress={toggleAllGroups}
          >
            <Icon
              name={allGroupsCollapsed ? "ChevronsUpDown" : "ChevronsDownUp"}
              size={15}
              color={theme.colors.foregroundMuted}
            />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("filter.buttonLabel")}
          accessibilityState={{ expanded: filtersOpen }}
          {...({ title: t("filter.buttonLabel") } as object)}
          style={filterButtonHighlighted ? [styles.filterBtn, styles.filterBtnActive] : styles.filterBtn}
          onPress={() => setFiltersOpen(true)}
        >
          <Icon
            name="Settings2"
            size={15}
            color={filterButtonHighlighted ? theme.colors.foreground : theme.colors.foregroundMuted}
          />
          {filterButtonHighlighted ? <View style={styles.filterBadge} /> : null}
        </Pressable>
        {onOpenPairs ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("pairsModal.pickerButton")}
            {...({ title: t("pairsModal.pickerButton") } as object)}
            style={hasPinnedPairs ? [styles.filterBtn, styles.filterBtnActive] : styles.filterBtn}
            onPress={onOpenPairs}
          >
            <Icon
              name="Bookmark"
              size={15}
              color={hasPinnedPairs ? theme.colors.accent : theme.colors.foregroundMuted}
            />
            {hasPinnedPairs ? <View style={styles.filterBadge} /> : null}
          </Pressable>
        ) : null}
        {canCreateConversation ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("create.buttonLabel")}
            {...({ title: t("create.buttonLabel") } as object)}
            style={styles.filterBtn}
            onPress={() => setCreateOpen(true)}
          >
            <Icon name="Plus" size={16} color={theme.colors.foreground} />
          </Pressable>
        ) : null}
      </View>

      {activeChips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsWrap}
          contentContainerStyle={styles.chipsRow}
        >
          {activeChips.map((chip) => (
            <Pressable
              key={chip.key}
              accessibilityRole="button"
              accessibilityLabel={t("filter.removeFilter", { label: chip.label })}
              style={styles.activeChip}
              onPress={chip.onClear}
            >
              {chip.provider && hasProviderIcon ? (
                <ProviderIcon
                  provider={chip.provider.id}
                  hostId={chip.provider.hostId}
                  size={12}
                  color={theme.colors.foregroundMuted}
                />
              ) : chip.icon ? (
                <Icon name={chip.icon.icon} size={12} color={chip.icon.color} />
              ) : null}
              <Text
                style={chip.truncate ? styles.activeChipTextTruncate : styles.activeChipText}
                numberOfLines={chip.truncate ? 1 : undefined}
              >
                {chip.label}
              </Text>
              <Icon name="X" size={11} color={theme.colors.foregroundMuted} />
            </Pressable>
          ))}
          {sessionFilterCount > 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("filter.clearFilters")}
              style={styles.resetChip}
              onPress={clearFilters}
            >
              <Text style={styles.resetChipText}>{t("filter.clearFiltersShort")}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      ) : null}

      <List
        style={styles.list}
        contentContainerStyle={styles.content}
        data={items}
        keyExtractor={keyOfItem}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={5}
        renderItem={renderItem}
        ListEmptyComponent={listEmpty}
      />

      <PickerFiltersModal
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        theme={theme}
        t={t}
        hosts={hosts}
        hostStyles={hostStyles}
        multiHost={multiHost}
        projects={sortedProjectOptions}
        pinnedProjects={pinnedProjectSet}
        hasPinnedWorkspaces={hasPinnedConversation}
        providers={providerOptions}
        filters={resolvedFilters}
        prefs={prefs}
        onChangeFilters={setFilters}
        onChangePrefs={setPickerPrefs}
        onClearFilters={clearFilters}
        onResetDisplay={resetDisplay}
      />

      <NewConversationModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        theme={theme}
        t={t}
        defaultWorkspace={defaultWorkspace}
        fromOtherPane={fromOtherPane}
        currentHostId={currentHostId}
        onOpenNative={onOpenNative}
        onCreated={onPick}
      />
    </View>
  );
});
