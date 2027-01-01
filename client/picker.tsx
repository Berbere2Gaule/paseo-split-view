import type { PluginAgentSnapshot, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { AgentRef, Group, PluginHostProps, ProjectRef } from "@getpaseo/plugin/client";
import { useAgent, useAgents, useProjects, useWorkspace, useWorkspaces } from "@getpaseo/plugin/client";
import {
  FlatList as HostFlatList,
  Icon,
  ProjectIcon,
  ProviderIcon,
} from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useMemo, useState, type ReactElement } from "react";
import {
  FlatList as NativeFlatList,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSplitTranslation, type Translate } from "./i18n";
import { useWorkspaceLabelColors } from "./label-colors";
import {
  canCreateConversation,
  NewConversationModal,
  type DefaultWorkspaceHint,
} from "./new-conversation-modal";
import { isDarkAppearance, labelPillColors, type LabelPillColors } from "../shared/label-colors";
import { normalizeGroupBy, PickerDisplayModal, sortLabel } from "./picker-display";
import { PickerFiltersModal, type ProviderFilterOption } from "./picker-filters";
import {
  fold,
  formatConversationLabels,
  isHostOffline,
  mostUrgentAlert,
  relativeTime,
  selectAgentDisplay,
  selectWorkspaceDisplay,
  statusText,
  toneColor,
  toneOf,
  useHostInfo,
  workspaceLabelOf,
  type AlertTone,
  type SidebarHostStyle,
  type Tone,
} from "./status";
import {
  clearModalFilters,
  compareTitleLabels,
  conversationSortLabel,
  countModalFilters,
  labelFilterOptions,
  matchesLabelFilter,
  toggleListValue,
  type PickerFilterState,
} from "../shared/settings";
import {
  buildProjectLabels,
  compareAgentUrgency,
  formatProviderName,
  OTHER_PROJECT_KEY,
  periodCutoffMs,
  resetPickerPrefs,
  setGroupsCollapsed,
  setPickerFilters,
  setPickerPrefs,
  sortPickerGroups,
  sortProjectOptions,
  toggleCollapseGroup,
  togglePinProject,
  useCollapsedGroups,
  usePickerFilters,
  usePickerPrefs,
  usePinnedProjects,
  type ProjectGroupEntry,
} from "./store";
import {
  CONTROL_SIZE,
  HINT_ICON,
  IconButton,
  LINE_ICON,
  LineIcon,
  pressable,
  RADIUS,
  SearchField,
  StatusDot,
  textSize,
  titleSize,
  TOUCH,
} from "./ui";

type Theme = PluginHostProps["theme"];

const List = typeof HostFlatList === "function" ? HostFlatList : NativeFlatList;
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
const isLabelledWorkspace = (ws: PluginWorkspaceSnapshot) => ws.labels.length > 0;
const groupWorkspaceByLabel = (ws: PluginWorkspaceSnapshot) => ws.labels;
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
      readonly alertTone: AlertTone | null;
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
      hostTabsWrap: {
        flexGrow: 0,
        marginTop: compact ? 8 : 10,
      },
      hostTabsRow: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: compact ? 8 : 12,
        paddingVertical: 2,
      },
      hostTab: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        minHeight: TOUCH ? 32 : 28,
        paddingHorizontal: 11,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface0,
        maxWidth: 180,
      },
      hostTabActive: { borderColor: theme.colors.accent },
      hostTabText: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        flexShrink: 1,
      },
      hostTabTextActive: {
        color: theme.colors.foreground,
        fontWeight: "600" as const,
      },
      // In a narrow pane the buttons move below the search field instead of squeezing it.
      toolbar: {
        flexDirection: "row" as const,
        flexWrap: "wrap" as const,
        alignItems: "center" as const,
        gap: 6,
        marginHorizontal: compact ? 8 : 12,
        marginTop: compact ? 8 : 12,
        marginBottom: 4,
      },
      toolbarAfterHostTabs: {
        marginTop: 6,
      },
      toolbarButtons: {
        flexDirection: "row" as const,
        gap: 4,
      },
      search: { flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0 },
      filterBadge: { position: "absolute" as const, top: 3, right: 3 },
      filterCountBadge: {
        position: "absolute" as const,
        top: -4,
        right: -4,
        minWidth: 16,
        height: 16,
        paddingHorizontal: 4,
        borderRadius: 8,
        backgroundColor: theme.colors.accent,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      },
      filterCountText: {
        color: theme.colors.accentForeground ?? theme.colors.foreground,
        fontSize: 10,
        fontWeight: "600" as const,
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
        gap: 6,
        minHeight: TOUCH ? 32 : 28,
        paddingHorizontal: 11,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: theme.colors.accent,
        maxWidth: 260,
      },
      activeChipText: {
        color: theme.colors.foreground,
        fontSize: textSize(theme),
      },
      activeChipTextTruncate: {
        color: theme.colors.foreground,
        fontSize: textSize(theme),
        flexShrink: 1,
      },
      resetChip: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        minHeight: TOUCH ? 32 : 28,
        paddingHorizontal: 11,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface0,
      },
      resetChipText: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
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
        minHeight: CONTROL_SIZE,
        paddingHorizontal: 4,
        borderRadius: RADIUS.box,
      },
      sectionTitle: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        flex: 1,
        minWidth: 0,
      },
      sectionCount: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        opacity: 0.7,
        flexShrink: 0,
      },
      sectionPinMuted: { opacity: 0.45 },
      row: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: compact ? 12 : 9,
        borderRadius: RADIUS.box,
      },
      rowDisabled: { opacity: 0.5 },
      rowBody: { flex: 1, minWidth: 0, gap: 2 },
      titleLine: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
      title: {
        flexShrink: 1,
        color: theme.colors.foreground,
        fontSize: titleSize(theme),
      },
      detailLine: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 4,
      },
      detail: {
        flexShrink: 1,
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
      },
      preview: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        opacity: 0.78,
      },
      mark: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: RADIUS.pill,
        backgroundColor: theme.colors.surface2,
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        overflow: "hidden" as const,
        flexShrink: 0,
      },
      hint: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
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
  disabled,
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
  disabled: boolean;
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
      accessibilityState={{ disabled }}
      disabled={disabled}
      style={pressable(theme, disabled ? [styles.row, styles.rowDisabled] : styles.row, first && !disabled)}
      onPress={press}
    >
      <StatusDot color={toneColor(theme, toneOf(agent))} />
      <View style={styles.rowBody}>
        <View style={styles.titleLine}>
          {hasProviderIcon ? (
            <LineIcon>
              <ProviderIcon
                provider={agent.provider}
                hostId={agent.hostId}
                size={LINE_ICON}
                color={theme.colors.foregroundMuted}
              />
            </LineIcon>
          ) : null}
          <Text
            style={styles.title}
            numberOfLines={1}
            ellipsizeMode={agent.parentAgentId ? "middle" : "tail"}
          >
            {labels.primary}
          </Text>
          {mark ? (
            <Text style={styles.mark} numberOfLines={1}>
              {mark}
            </Text>
          ) : null}
        </View>
        {details.length > 0 ? (
          labels.host && hostStyle ? (
            <View style={styles.detailLine}>
              <LineIcon>
                <Icon name={hostStyle.icon} size={HINT_ICON} color={hostStyle.color} />
              </LineIcon>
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

/** The local servers of the workspace shown on the other side, above the conversations. */
function LocalServersRow({
  place,
  theme,
  styles,
  t,
  onPress,
}: {
  place: string | null;
  theme: Theme;
  styles: Styles;
  t: Translate;
  onPress(): void;
}) {
  const title = t("common.localServers");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, place].filter(Boolean).join(", ")}
      style={pressable(theme, styles.row)}
      onPress={onPress}
    >
      {/* Keeps the room of a conversation's dot, so that icons and titles line up. */}
      <StatusDot color="transparent" />
      <View style={styles.rowBody}>
        <View style={styles.titleLine}>
          <LineIcon>
            <Icon name="Globe" size={LINE_ICON} color={theme.colors.foregroundMuted} />
          </LineIcon>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </View>
        {place ? (
          <Text style={styles.detail} numberOfLines={1}>
            {place}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * Every conversation across connected hosts and workspaces, with Paseo-style search,
 * device/workspace/status filtering, and persisted grouping/sorting/density controls.
 */
export const ConversationPicker = memo(function ConversationPicker({
  theme,
  layout,
  marks,
  disabledKey = null,
  defaultWorkspace,
  fromOtherPane,
  currentHostId,
  listHeader,
  localServers = null,
  onOpenPairs,
  hasPinnedPairs = false,
  onOpenNative,
  onPick,
}: Pick<PluginHostProps, "theme" | "layout"> & {
  /** A short label for conversations already shown somewhere, keyed by `${hostId}:${agentId}`. */
  marks?: Readonly<Record<string, string>>;
  /** Conversation that cannot be picked, as `${hostId}:${agentId}`. */
  disabledKey?: string | null;
  /** Workspace pre-selected in the "New conversation" modal (e.g. the opposite pane's workspace). */
  defaultWorkspace?: DefaultWorkspaceHint | null;
  /** True when `defaultWorkspace` comes from the opposite split pane. */
  fromOtherPane?: boolean;
  /** Host ID of this plugin installation. */
  currentHostId?: string;
  /** Optional scrollable header rendered above the conversation list when search & filters are idle. */
  listHeader?: ReactElement | null;
  /** Offers the local servers of this place instead of a conversation. */
  localServers?: { readonly place: string | null; readonly onOpen: () => void } | null;
  /** Opens the saved/pinned pairs modal. */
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
  const darkTheme = isDarkAppearance(theme);
  const prefs = usePickerPrefs();
  const filters = usePickerFilters();
  const pinnedProjects = usePinnedProjects();
  const collapsedGroups = useCollapsedGroups();
  const pinnedProjectSet = useMemo(() => new Set(pinnedProjects), [pinnedProjects]);
  const collapsedGroupSet = useMemo(() => new Set(collapsedGroups), [collapsedGroups]);
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const labelColors = useWorkspaceLabelColors(
    hosts,
    currentHostId,
    filtersOpen || filters.labels.length > 0,
  );
  const needle = fold(query.trim());

  const activeHostFilter =
    filters.hostId && hosts.some((h) => h.serverId === filters.hostId) ? filters.hostId : null;
  const hostFilterList = useMemo(
    () => (activeHostFilter ? [activeHostFilter] : undefined),
    [activeHostFilter],
  );

  const effectiveGroupBy = normalizeGroupBy(prefs.groupBy, multiHost, activeHostFilter !== null);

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
  const needProviders = filtersOpen || filters.providers.length > 0;
  const needPinnedWorkspaces = filtersOpen || filters.pinnedOnly;
  const projectPillSort = prefs.sortBy;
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

  // Only labels that lead to a conversation are offered, as for pinned workspaces.
  const labelOptionsQuery = useMemo(
    () =>
      filtersOpen
        ? { hosts: hostFilterList, where: isLabelledWorkspace, groupBy: groupWorkspaceByLabel }
        : EMPTY_WORKSPACE_GROUP_QUERY,
    [filtersOpen, hostFilterList],
  );
  const labelGroups = useWorkspaces(labelOptionsQuery);
  const labelOptions = useMemo(
    () =>
      labelFilterOptions(
        labelGroups
          .filter((group) => group.items.some((ref) => activeWorkspaceKeys.has(ref.key)))
          .map((group) => group.key),
        filters.labels,
      ),
    [labelGroups, activeWorkspaceKeys, filters.labels],
  );
  const labelledWorkspaceQuery = useMemo(
    () =>
      filters.labels.length > 0
        ? {
            hosts: hostFilterList,
            where: (ws: PluginWorkspaceSnapshot) => matchesLabelFilter(ws.labels, filters.labels),
          }
        : EMPTY_WORKSPACE_QUERY,
    [filters.labels, hostFilterList],
  );
  const labelledWorkspaces = useWorkspaces(labelledWorkspaceQuery);
  const labelledWorkspaceKeys = useMemo(
    () => new Set(labelledWorkspaces.map((ref) => ref.key)),
    [labelledWorkspaces],
  );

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

  const activeProviders = useMemo(
    () => filters.providers.filter((id) => providerOptions.some((p) => p.id === id)),
    [filters.providers, providerOptions],
  );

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
        workspace.labels.some((label) => fold(label).includes(needle)) ||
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
      if (activeProviders.length > 0 && !activeProviders.includes(agent.provider)) return false;
      if (filters.labels.length > 0 && !labelledWorkspaceKeys.has(agent.workspace.key)) return false;
      if (filters.pinnedOnly && !pinnedWorkspaceKeys.has(agent.workspace.key)) return false;
      if (periodCutoff !== null) {
        const time = Date.parse(agent.lastActivityAt);
        if (Number.isNaN(time) || time < periodCutoff) return false;
      }
      const hasPermission = (agent.pendingPermissions?.length ?? 0) > 0;
      if (filters.status === "active") {
        const active =
          agent.status === "running" ||
          agent.status === "initializing" ||
          agent.requiresAttention ||
          hasPermission;
        if (!active) return false;
      } else if (filters.status === "attention") {
        if (!agent.requiresAttention && !hasPermission && agent.status !== "error") return false;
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
      activeProviders,
      workspaceProjects,
      filters.labels,
      labelledWorkspaceKeys,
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
      const labelA = conversationSortLabel(
        { title: a.title, parentAgentId: a.parentAgentId, workspaceKey: a.workspace.key },
        workspaceLabels,
        sharedWorkspaceKeys,
      );
      const labelB = conversationSortLabel(
        { title: b.title, parentAgentId: b.parentAgentId, workspaceKey: b.workspace.key },
        workspaceLabels,
        sharedWorkspaceKeys,
      );
      return compareTitleLabels(labelA, labelB);
    };
  }, [prefs.sortBy, workspaceLabels, sharedWorkspaceKeys]);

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

  // Surface error / attention dots on collapsed group headers so hidden alerts stay visible.
  const trackCollapsedAlerts =
    effectiveGroupBy !== "none" &&
    groupBy !== undefined &&
    needle.length === 0 &&
    collapsedGroups.length > 0;
  const collapsedErrorQuery = useMemo(
    () =>
      trackCollapsedAlerts
        ? {
            hosts: hostFilterList,
            where: (agent: PluginAgentSnapshot) =>
              where(agent) && (agent.status === "error" || agent.attentionReason === "error"),
            groupBy,
          }
        : EMPTY_AGENT_GROUP_QUERY,
    [trackCollapsedAlerts, hostFilterList, where, groupBy],
  );
  const collapsedAttentionQuery = useMemo(
    () =>
      trackCollapsedAlerts
        ? {
            hosts: hostFilterList,
            where: (agent: PluginAgentSnapshot) => where(agent) && agent.requiresAttention,
            groupBy,
          }
        : EMPTY_AGENT_GROUP_QUERY,
    [trackCollapsedAlerts, hostFilterList, where, groupBy],
  );
  const collapsedReplyQuery = useMemo(
    () =>
      trackCollapsedAlerts
        ? {
            hosts: hostFilterList,
            where: (agent: PluginAgentSnapshot) => where(agent) && toneOf(agent) === "reply",
            groupBy,
          }
        : EMPTY_AGENT_GROUP_QUERY,
    [trackCollapsedAlerts, hostFilterList, where, groupBy],
  );
  const collapsedErrorGroups = useAgents(collapsedErrorQuery);
  const collapsedAttentionGroups = useAgents(collapsedAttentionQuery);
  const collapsedReplyGroups = useAgents(collapsedReplyQuery);
  const collapsedAlerts = useMemo(() => {
    const tones = new Map<string, Tone[]>();
    const collect = (groups: typeof collapsedErrorGroups, tone: Tone) => {
      for (const group of groups) {
        if (group.items.length > 0) tones.set(group.key, [...(tones.get(group.key) ?? []), tone]);
      }
    };
    collect(collapsedErrorGroups, "error");
    collect(collapsedReplyGroups, "reply");
    collect(collapsedAttentionGroups, "review");
    return tones;
  }, [collapsedErrorGroups, collapsedReplyGroups, collapsedAttentionGroups]);

  const { items, firstRef, visibleCollapseKeys, allGroupsCollapsed } = useMemo(() => {
    const out: ListItem[] = [];
    let first: AgentRef | null = null;
    const collapseKeys: string[] = [];
    const forceExpanded = needle.length > 0;
    if (isGroupList(result)) {
      const sortedGroups = sortPickerGroups(result, {
        sortBy: prefs.sortBy,
        pinnedKeys: effectiveGroupBy === "project" ? pinnedProjectSet : undefined,
      });
      for (const group of sortedGroups) {
        const collapseKey = `${effectiveGroupBy}:${group.key}`;
        collapseKeys.push(collapseKey);
        const collapsed = !forceExpanded && collapsedGroupSet.has(collapseKey);
        const alertTone = collapsed ? mostUrgentAlert(collapsedAlerts.get(group.key) ?? []) : null;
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
          alertTone,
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
    prefs.sortBy,
    effectiveGroupBy,
    pinnedProjectSet,
    collapsedGroupSet,
    collapsedAlerts,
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
    setPickerFilters((prev) => clearModalFilters(prev));
  }, []);

  const resetDisplay = useCallback(() => {
    resetPickerPrefs();
  }, []);

  const resolvedFilters = useMemo<PickerFilterState>(
    () => ({
      ...filters,
      hostId: activeHostFilter,
      project: activeProject,
      providers: activeProviders,
    }),
    [filters, activeHostFilter, activeProject, activeProviders],
  );
  const activeFilterCount = countModalFilters(resolvedFilters);
  const filterButtonHighlighted = activeFilterCount > 0;

  const filterButtonLabel =
    activeFilterCount > 0
      ? `${t("filter.buttonLabel")} (${activeFilterCount})`
      : t("filter.buttonLabel");
  const displayButtonLabel = `${t("filter.displayLabel")} (${sortLabel(prefs.sortBy, t)})`;

  const activeChips = useMemo(() => {
    const chips: Array<{
      key: string;
      label: string;
      icon?: SidebarHostStyle | null;
      provider?: { readonly id: string; readonly hostId?: string } | null;
      labelPalette?: LabelPillColors | null;
      truncate?: boolean;
      onClear(): void;
    }> = [];
    if (activeProject) {
      chips.push({
        key: "project",
        label: projectLabels.get(activeProject) ?? activeProject,
        truncate: true,
        onClear: () => setPickerFilters((prev) => ({ ...prev, project: null })),
      });
    }
    for (const provider of providerOptions) {
      if (!activeProviders.includes(provider.id)) continue;
      chips.push({
        key: `provider:${provider.id}`,
        label: provider.label,
        provider,
        onClear: () =>
          setPickerFilters((prev) => ({
            ...prev,
            providers: toggleListValue(prev.providers, provider.id),
          })),
      });
    }
    for (const label of filters.labels) {
      const color = labelColors.get(label);
      const labelPalette = color ? labelPillColors(color, darkTheme, true) : null;
      chips.push({
        key: `label:${label}`,
        label,
        icon: labelPalette ? null : { icon: "Tag", color: theme.colors.foregroundMuted },
        labelPalette,
        truncate: true,
        onClear: () =>
          setPickerFilters((prev) => ({ ...prev, labels: toggleListValue(prev.labels, label) })),
      });
    }
    if (filters.status !== "all") {
      chips.push({
        key: "status",
        label:
          filters.status === "active" ? t("filter.statusActive") : t("filter.statusAttention"),
        onClear: () => setPickerFilters((prev) => ({ ...prev, status: "all" })),
      });
    }
    if (filters.pinnedOnly) {
      chips.push({
        key: "pinnedOnly",
        label: t("filter.pinnedOnly"),
        icon: { icon: "Pin", color: theme.colors.accent },
        onClear: () => setPickerFilters((prev) => ({ ...prev, pinnedOnly: false })),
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
        onClear: () => setPickerFilters((prev) => ({ ...prev, period: "all" })),
      });
    }
    return chips;
  }, [
    activeProject,
    activeProviders,
    providerOptions,
    projectLabels,
    filters.labels,
    labelColors,
    darkTheme,
    filters.status,
    filters.pinnedOnly,
    filters.period,
    theme.colors.accent,
    theme.colors.foregroundMuted,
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
              style={pressable(theme, styles.sectionHeaderMain)}
              onPress={() => toggleCollapseGroup(item.collapseKey)}
            >
              <Icon
                name={item.collapsed ? "ChevronRight" : "ChevronDown"}
                size={HINT_ICON}
                color={theme.colors.foregroundMuted}
              />
              {hasProjectIcon && item.projectRef ? (
                <ProjectIcon project={item.projectRef} size={LINE_ICON} displayName={item.title} />
              ) : headerHostStyle ? (
                <Icon name={headerHostStyle.icon} size={LINE_ICON} color={headerHostStyle.color} />
              ) : null}
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {item.title}
              </Text>
              {item.alertTone ? (
                <StatusDot
                  accessibilityLabel={t("picker.groupAttentionLabel", { group: item.title })}
                  color={toneColor(theme, item.alertTone)}
                />
              ) : null}
              <Text style={styles.sectionCount}>{item.count}</Text>
            </Pressable>
            {item.pinnable ? (
              <View style={item.pinned ? null : styles.sectionPinMuted}>
                <IconButton
                  icon="Pin"
                  title={pinLabel}
                  iconSize={LINE_ICON}
                  color={item.pinned ? theme.colors.accent : undefined}
                  state={{ selected: item.pinned }}
                  theme={theme}
                  onPress={() => togglePinProject(item.groupKey)}
                />
              </View>
            ) : null}
          </View>
        );
      }
      return (
        <ConversationRow
          agentRef={item.agentRef}
          first={item.isFirst && needle.length > 0}
          mark={marks?.[`${item.agentRef.hostId}:${item.agentRef.id}`]}
          disabled={disabledKey === `${item.agentRef.hostId}:${item.agentRef.id}`}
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
      disabledKey,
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
        {needle || activeFilterCount > 0 || activeHostFilter !== null
          ? t("picker.emptySearch")
          : t("picker.emptyList")}
      </Text>
    ),
    [styles.hint, needle, activeFilterCount, activeHostFilter, t],
  );

  return (
    <View style={styles.root}>
      {multiHost ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.hostTabsWrap}
          contentContainerStyle={styles.hostTabsRow}
        >
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeHostFilter === null }}
            accessibilityLabel={t("picker.filterAllHostsLabel")}
            hitSlop={3}
            style={pressable(
              theme,
              activeHostFilter === null ? [styles.hostTab, styles.hostTabActive] : styles.hostTab,
              activeHostFilter === null,
            )}
            onPress={() => setPickerFilters((prev) => ({ ...prev, hostId: null, project: null }))}
          >
            <Text
              numberOfLines={1}
              style={
                activeHostFilter === null
                  ? [styles.hostTabText, styles.hostTabTextActive]
                  : styles.hostTabText
              }
            >
              {t("common.allHosts")}
            </Text>
          </Pressable>
          {hosts.map((h) => {
            const active = activeHostFilter === h.serverId;
            const label = h.label || h.serverId;
            const offline = isHostOffline(h.status);
            const hostStyle = hostStyles.get(h.serverId) ?? null;
            const dotColor = offline
              ? theme.colors.statusDanger
              : h.status === "online"
                ? theme.colors.accent
                : theme.colors.foregroundMuted;
            return (
              <Pressable
                key={h.serverId}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={t("picker.filterHostLabel", { host: label })}
                hitSlop={3}
                style={pressable(
                  theme,
                  active ? [styles.hostTab, styles.hostTabActive] : styles.hostTab,
                  active,
                )}
                onPress={() =>
                  setPickerFilters((prev) => ({
                    ...prev,
                    hostId: active ? null : h.serverId,
                    project: null,
                  }))
                }
              >
                {hostStyle ? (
                  <Icon
                    name={hostStyle.icon}
                    size={LINE_ICON}
                    color={offline ? theme.colors.statusDanger : hostStyle.color}
                  />
                ) : (
                  <StatusDot color={dotColor} />
                )}
                <Text
                  numberOfLines={1}
                  style={
                    active ? [styles.hostTabText, styles.hostTabTextActive] : styles.hostTabText
                  }
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={multiHost ? [styles.toolbar, styles.toolbarAfterHostTabs] : styles.toolbar}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={submit}
          placeholder={t("picker.searchPlaceholder")}
          autoFocus={Platform.OS === "web" && !layout.compact}
          returnKeyType="go"
          accessibilityLabel={t("picker.searchLabel")}
          clearLabel={t("picker.clearSearch")}
          theme={theme}
          style={styles.search}
        />
        <View style={styles.toolbarButtons}>
          {effectiveGroupBy !== "none" && visibleCollapseKeys.length > 1 && needle.length === 0 ? (
            <IconButton
              icon={allGroupsCollapsed ? "ChevronsUpDown" : "ChevronsDownUp"}
              title={
                allGroupsCollapsed ? t("picker.expandAllGroups") : t("picker.collapseAllGroups")
              }
              theme={theme}
              onPress={toggleAllGroups}
            />
          ) : null}
          <IconButton
            icon="ArrowDownWideNarrow"
            title={displayButtonLabel}
            state={{ expanded: displayOpen }}
            theme={theme}
            onPress={() => setDisplayOpen(true)}
          />
          <IconButton
            icon="Funnel"
            title={filterButtonLabel}
            state={{ expanded: filtersOpen }}
            selected={filterButtonHighlighted}
            color={filterButtonHighlighted ? theme.colors.foreground : undefined}
            theme={theme}
            onPress={() => setFiltersOpen(true)}
          >
            {activeFilterCount > 0 ? (
              <View style={styles.filterCountBadge}>
                <Text style={styles.filterCountText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </IconButton>
          {onOpenPairs ? (
            <IconButton
              icon="Bookmark"
              title={t("pairsModal.pickerButton")}
              color={hasPinnedPairs ? theme.colors.accent : undefined}
              theme={theme}
              onPress={onOpenPairs}
            >
              {hasPinnedPairs ? (
                <StatusDot color={theme.colors.accent} style={styles.filterBadge} />
              ) : null}
            </IconButton>
          ) : null}
          {canCreateConversation ? (
            <IconButton
              icon="Plus"
              title={t("create.buttonLabel")}
              color={theme.colors.foreground}
              theme={theme}
              onPress={() => setCreateOpen(true)}
            />
          ) : null}
        </View>
      </View>

      {activeChips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsWrap}
          contentContainerStyle={styles.chipsRow}
        >
          {activeChips.map((chip) => {
            const palette = chip.labelPalette;
            return (
              <Pressable
                key={chip.key}
                accessibilityRole="button"
                accessibilityLabel={t("filter.removeFilter", { label: chip.label })}
                hitSlop={3}
                style={pressable(
                  theme,
                  palette
                    ? [
                        styles.activeChip,
                        { backgroundColor: palette.background, borderColor: palette.border },
                      ]
                    : styles.activeChip,
                  !palette,
                )}
                onPress={chip.onClear}
              >
                {palette ? (
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: palette.foreground,
                    }}
                  />
                ) : chip.provider && hasProviderIcon ? (
                  <ProviderIcon
                    provider={chip.provider.id}
                    hostId={chip.provider.hostId}
                    size={LINE_ICON}
                    color={theme.colors.foregroundMuted}
                  />
                ) : chip.icon ? (
                  <Icon name={chip.icon.icon} size={LINE_ICON} color={chip.icon.color} />
                ) : null}
                <Text
                  style={[
                    chip.truncate ? styles.activeChipTextTruncate : styles.activeChipText,
                    palette ? { color: palette.foreground } : null,
                  ]}
                  numberOfLines={chip.truncate ? 1 : undefined}
                >
                  {chip.label}
                </Text>
                <Icon
                  name="X"
                  size={HINT_ICON}
                  color={palette ? palette.foreground : theme.colors.foregroundMuted}
                />
              </Pressable>
            );
          })}
          {activeChips.length > 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("filter.clearFilters")}
              hitSlop={3}
              style={pressable(theme, styles.resetChip)}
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
        ListHeaderComponent={
          <>
            {/* Filters are about conversations: only a search can put this row aside. */}
            {localServers && fold(t("common.localServers")).includes(needle) ? (
              <LocalServersRow
                place={localServers.place}
                theme={theme}
                styles={styles}
                t={t}
                onPress={localServers.onOpen}
              />
            ) : null}
            {needle.length === 0 && activeFilterCount === 0 && activeHostFilter === null
              ? (listHeader ?? null)
              : null}
          </>
        }
        ListEmptyComponent={listEmpty}
      />

      <PickerFiltersModal
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        theme={theme}
        t={t}
        compact={layout.compact}
        projects={sortedProjectOptions}
        pinnedProjects={pinnedProjectSet}
        hasPinnedWorkspaces={hasPinnedConversation}
        providers={providerOptions}
        labels={labelOptions}
        labelColors={labelColors}
        filters={resolvedFilters}
        onChangeFilters={setPickerFilters}
        onClearFilters={clearFilters}
      />

      <PickerDisplayModal
        open={displayOpen}
        onOpenChange={setDisplayOpen}
        theme={theme}
        t={t}
        compact={layout.compact}
        multiHost={multiHost}
        hasActiveHostFilter={activeHostFilter !== null}
        prefs={prefs}
        onChangePrefs={setPickerPrefs}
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
