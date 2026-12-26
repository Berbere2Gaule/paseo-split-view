import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";
import {
  COMPOSER_MODE_VALUES,
  DEFAULT_COMPOSER_MODE,
  DEFAULT_ORIENTATION,
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  LEGACY_GROUP_BY_VALUES,
  MAX_COLLAPSED_GROUPS,
  MAX_PINNED_PAIRS,
  MAX_PINNED_PROJECTS,
  MAX_RATIO,
  MAX_RECENT_PAIRS,
  MIN_RATIO,
  normalizeSavedGroupBy,
  ORIENTATION_VALUES,
  SORT_BY_VALUES,
} from "./logic";

export {
  agentUrgencyPriority,
  applyForwardPrefix,
  assignAgent,
  buildProjectLabels,
  canChooseIsolation,
  clampRatio,
  clampRatioForSize,
  clearModalFilters,
  commitCompareSession,
  compareAgentUrgency,
  compareTitleLabels,
  COMPOSER_MODE_VALUES,
  composerPropFor,
  computeConversationLabels,
  conversationSortLabel,
  countModalFilters,
  createSplitStoreCore,
  DEFAULT_COMPOSER_MODE,
  DEFAULT_COMPOSER_MODES,
  DEFAULT_ORIENTATION,
  DEFAULT_PICKER_FILTERS,
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  DEFAULT_RATIOS,
  effectiveComposerProp,
  extractLastAssistantMessage,
  fold,
  formatProviderName,
  formatSlotSubtitle,
  GROUP_BY_VALUES,
  isPairPinned,
  labelFilterOptions,
  layoutMatchesSavedRecord,
  layoutToSavedRecord,
  LEGACY_GROUP_BY_VALUES,
  matchesLabelFilter,
  matchesPeriodFilter,
  MAX_COLLAPSED_GROUPS,
  MAX_COLLAPSED_PROJECT_PILLS,
  MAX_INLINE_PAIRS,
  MAX_PINNED_PAIRS,
  MAX_PINNED_PROJECTS,
  MAX_RATIO,
  MAX_RECENT_PAIRS,
  mergeHydratedLayout,
  MIN_PANE_WIDTH_NARROW,
  MIN_PANE_WIDTH_WIDE,
  MIN_RATIO,
  minPaneWidthForSize,
  NARROW_HORIZONTAL_THRESHOLD,
  normalizeGroupCollapseKey,
  normalizeProjectKey,
  normalizeSavedGroupBy,
  ORIENTATION_VALUES,
  OTHER_PROJECT_KEY,
  PERIOD_FILTER_VALUES,
  periodCutoffMs,
  projectWorkspaceInput,
  recordRecentPair,
  resolveSelectableProviders,
  samePairMembers,
  samePickerFilters,
  sameRatios,
  sameRecentPair,
  sameRecentPairs,
  sameStringList,
  savedRecordToLayout,
  selectInlinePairs,
  selectVisibleProjectPills,
  setCollapsedGroupsForKeys,
  shouldCaptureUndo,
  SORT_BY_VALUES,
  sortPickerGroups,
  sortProjectOptions,
  startCompareSession,
  toggleCollapsedGroup,
  toggleListValue,
  togglePinnedPair,
  togglePinnedProject,
  type AgentUrgencyFields,
  type CompareSession,
  type ComposerMode,
  type ComposerModes,
  type ConversationLabelInput,
  type ConversationLabels,
  type GroupBy,
  type HydratableLayout,
  type HydrationDirtyFlags,
  type InlinePairsSelection,
  type PairWithModes,
  type PeriodFilter,
  type PersistedLayoutRecord,
  type PersistedPairRecord,
  type PickerFilterState,
  type PickerPrefs,
  type ProjectGroupEntry,
  type ProjectIsolation,
  type ProjectOption,
  type ProviderModelChoice,
  type RawProviderEntry,
  type RecentPair,
  type ResolvedModel,
  type ResolvedProvider,
  type SortablePickerGroup,
  type SortBy,
  type SplitOrientation,
  type SplitRatios,
  type SplitStoreChanges,
  type StatusFilter,
  type TimelineEntryLike,
  type UndoSnapshot,
} from "./logic";

/**
 * The split view as this device last left it: conversations, split ratios, layout, and picker prefs.
 * Recoverable preferences use `.catch` so a single out-of-range or legacy value never invalidates
 * the entire saved layout document.
 */
export const layoutSettings = defineSettings({
  id: "layout",
  scope: "device",
  version: 1,
  schema: z.object({
    left: z.string().nullable().catch(null).default(null),
    leftHost: z.string().nullable().catch(null).default(null),
    right: z.string().nullable().catch(null).default(null),
    rightHost: z.string().nullable().catch(null).default(null),
    ratio: z.number().min(MIN_RATIO).max(MAX_RATIO).catch(DEFAULT_RATIO).default(DEFAULT_RATIO),
    verticalRatio: z
      .number()
      .min(MIN_RATIO)
      .max(MAX_RATIO)
      .catch(DEFAULT_RATIO)
      .default(DEFAULT_RATIO),
    orientation: z.enum(ORIENTATION_VALUES).catch(DEFAULT_ORIENTATION).default(DEFAULT_ORIENTATION),
    // .catch: a mode saved by an older version (such as "simple") falls back to the full composer.
    leftComposer: z
      .enum(COMPOSER_MODE_VALUES)
      .catch(DEFAULT_COMPOSER_MODE)
      .default(DEFAULT_COMPOSER_MODE),
    rightComposer: z
      .enum(COMPOSER_MODE_VALUES)
      .catch(DEFAULT_COMPOSER_MODE)
      .default(DEFAULT_COMPOSER_MODE),
    groupBy: z
      .enum(LEGACY_GROUP_BY_VALUES)
      .transform(normalizeSavedGroupBy)
      .catch(DEFAULT_PICKER_PREFS.groupBy)
      .default(DEFAULT_PICKER_PREFS.groupBy),
    groupSortBy: z
      .enum(SORT_BY_VALUES)
      .catch(DEFAULT_PICKER_PREFS.groupSortBy)
      .default(DEFAULT_PICKER_PREFS.groupSortBy),
    sortBy: z.enum(SORT_BY_VALUES).catch(DEFAULT_PICKER_PREFS.sortBy).default(DEFAULT_PICKER_PREFS.sortBy),
    showSubagents: z
      .boolean()
      .catch(DEFAULT_PICKER_PREFS.showSubagents)
      .default(DEFAULT_PICKER_PREFS.showSubagents),
    showPreview: z
      .boolean()
      .catch(DEFAULT_PICKER_PREFS.showPreview)
      .default(DEFAULT_PICKER_PREFS.showPreview),
    showTimestamps: z
      .boolean()
      .catch(DEFAULT_PICKER_PREFS.showTimestamps)
      .default(DEFAULT_PICKER_PREFS.showTimestamps),
    recentPairs: z
      .array(
        z.object({
          left: z.string(),
          leftHost: z.string().nullable().catch(null).default(null),
          right: z.string(),
          rightHost: z.string().nullable().catch(null).default(null),
        }),
      )
      .max(MAX_RECENT_PAIRS)
      .catch([])
      .default([]),
    pinnedPairs: z
      .array(
        z.object({
          left: z.string(),
          leftHost: z.string().nullable().catch(null).default(null),
          right: z.string(),
          rightHost: z.string().nullable().catch(null).default(null),
        }),
      )
      .max(MAX_PINNED_PAIRS)
      .catch([])
      .default([]),
    pinnedProjects: z
      .array(z.string())
      .max(MAX_PINNED_PROJECTS)
      .catch([])
      .default([]),
    collapsedGroups: z
      .array(z.string())
      .max(MAX_COLLAPSED_GROUPS)
      .catch([])
      .default([]),
  }),
});

export type LayoutSettings = z.infer<typeof layoutSettings.schema>;
