import type { PluginHostProps } from "@getpaseo/plugin/client";
import { Icon, Modal, ProviderIcon } from "@getpaseo/plugin/client/ui";
import { memo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  isDarkAppearance,
  labelPillColors,
  type WorkspaceLabelColorName,
} from "../shared/label-colors";
import {
  countModalFilters,
  DEFAULT_PICKER_FILTERS,
  MAX_COLLAPSED_PROJECT_PILLS,
  selectVisibleProjectPills,
  toggleListValue,
  type PeriodFilter,
  type PickerFilterState,
  type ProjectOption,
  type StatusFilter,
} from "../shared/settings";
import type { Translate } from "./i18n";
import { HINT_ICON, LINE_ICON, pressable, RADIUS, textSize, TOUCH } from "./ui";
import {
  modalContentStyle,
  Pill,
  PillField,
  pressedValue,
  ResetButton,
  ToggleRow,
} from "./picker-controls";

export interface ProviderFilterOption {
  readonly id: string;
  readonly label: string;
  readonly hostId?: string;
}

const hasModal = typeof Modal === "function";
const hasProviderIcon = typeof ProviderIcon === "function";

/** What the list contains. How it is sorted and laid out lives in the display menu. */
export const PickerFiltersModal = memo(function PickerFiltersModal({
  open,
  onOpenChange,
  theme,
  t,
  compact,
  projects,
  pinnedProjects,
  hasPinnedWorkspaces,
  providers,
  labels,
  labelColors,
  filters,
  onChangeFilters,
  onClearFilters,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  theme: PluginHostProps["theme"];
  t: Translate;
  compact: boolean;
  projects: readonly ProjectOption[];
  pinnedProjects: ReadonlySet<string>;
  hasPinnedWorkspaces: boolean;
  providers: readonly ProviderFilterOption[];
  labels: readonly string[];
  labelColors?: ReadonlyMap<string, WorkspaceLabelColorName>;
  filters: PickerFilterState;
  onChangeFilters(next: PickerFilterState): void;
  onClearFilters(): void;
}) {
  const [projectsExpanded, setProjectsExpanded] = useState(false);

  if (!hasModal || !open) return null;
  const dark = isDarkAppearance(theme);

  const statusOptions: readonly { value: StatusFilter; label: string }[] = [
    { value: "all", label: t("filter.statusAll") },
    { value: "active", label: t("filter.statusActive") },
    { value: "attention", label: t("filter.statusAttention") },
  ];

  const periodOptions: readonly { value: PeriodFilter; label: string }[] = [
    { value: "all", label: t("filter.periodAll") },
    { value: "today", label: t("filter.periodToday") },
    { value: "week", label: t("filter.periodWeek") },
    { value: "month", label: t("filter.periodMonth") },
  ];

  const { visible: visibleProjects, hiddenCount: hiddenProjectsCount } = selectVisibleProjectPills(
    projects,
    filters.project,
    projectsExpanded,
  );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("filter.buttonLabel")}
      icon={<Icon name="Funnel" size={16} color={theme.colors.foreground} />}
    >
      <Modal.Content contentContainerStyle={modalContentStyle(compact)}>
        <PillField title={t("filter.status")} compact={compact} theme={theme}>
          {statusOptions.map((opt) => (
            <Pill
              key={opt.value}
              role="radio"
              label={opt.label}
              active={filters.status === opt.value}
              accessibilityLabel={`${t("filter.status")}: ${opt.label}`}
              theme={theme}
              onPress={() =>
                onChangeFilters({
                  ...filters,
                  status: pressedValue(filters.status, opt.value, DEFAULT_PICKER_FILTERS.status),
                })
              }
            />
          ))}
        </PillField>

        <PillField title={t("filter.period")} compact={compact} theme={theme}>
          {periodOptions.map((opt) => (
            <Pill
              key={opt.value}
              role="radio"
              label={opt.label}
              active={filters.period === opt.value}
              accessibilityLabel={`${t("filter.period")}: ${opt.label}`}
              theme={theme}
              onPress={() =>
                onChangeFilters({
                  ...filters,
                  period: pressedValue(filters.period, opt.value, DEFAULT_PICKER_FILTERS.period),
                })
              }
            />
          ))}
        </PillField>

        {projects.length > 0 ? (
          <PillField title={t("filter.project")} compact={compact} theme={theme}>
            <Pill
              role="radio"
              label={t("filter.allProjects")}
              active={filters.project === null}
              accessibilityLabel={`${t("filter.project")}: ${t("filter.allProjects")}`}
              theme={theme}
              onPress={() => onChangeFilters({ ...filters, project: null })}
            />
            {visibleProjects.map((project) => {
              const active = filters.project === project.key;
              return (
                <Pill
                  key={project.key}
                  role="radio"
                  label={project.label}
                  active={active}
                  accessibilityLabel={`${t("filter.project")}: ${project.label}`}
                  icon={
                    pinnedProjects.has(project.key) ? (
                      <Icon
                        name="Pin"
                        size={LINE_ICON}
                        color={active ? theme.colors.foreground : theme.colors.accent}
                      />
                    ) : undefined
                  }
                  theme={theme}
                  onPress={() =>
                    onChangeFilters({
                      ...filters,
                      project: pressedValue<string | null>(filters.project, project.key, null),
                    })
                  }
                />
              );
            })}
            {hiddenProjectsCount > 0 ? (
              <Pill
                role="button"
                label={t("filter.showMoreProjects", { count: hiddenProjectsCount })}
                icon={<Icon name="ChevronDown" size={HINT_ICON} color={theme.colors.foregroundMuted} />}
                theme={theme}
                onPress={() => setProjectsExpanded(true)}
              />
            ) : projectsExpanded && projects.length > MAX_COLLAPSED_PROJECT_PILLS ? (
              <Pill
                role="button"
                label={t("filter.showFewerProjects")}
                icon={<Icon name="ChevronUp" size={HINT_ICON} color={theme.colors.foregroundMuted} />}
                theme={theme}
                onPress={() => setProjectsExpanded(false)}
              />
            ) : null}
          </PillField>
        ) : null}

        {providers.length > 1 || filters.providers.length > 0 ? (
          <PillField title={t("filter.provider")} multiple compact={compact} theme={theme}>
            <Pill
              role="checkbox"
              label={t("filter.allProviders")}
              active={filters.providers.length === 0}
              accessibilityLabel={`${t("filter.provider")}: ${t("filter.allProviders")}`}
              theme={theme}
              onPress={() => onChangeFilters({ ...filters, providers: [] })}
            />
            {providers.map((provider) => {
              const active = filters.providers.includes(provider.id);
              return (
                <Pill
                  key={provider.id}
                  role="checkbox"
                  label={provider.label}
                  active={active}
                  accessibilityLabel={`${t("filter.provider")}: ${provider.label}`}
                  icon={
                    hasProviderIcon ? (
                      <ProviderIcon
                        provider={provider.id}
                        hostId={provider.hostId}
                        size={LINE_ICON}
                        color={active ? theme.colors.foreground : theme.colors.foregroundMuted}
                      />
                    ) : undefined
                  }
                  theme={theme}
                  onPress={() =>
                    onChangeFilters({
                      ...filters,
                      providers: toggleListValue(filters.providers, provider.id),
                    })
                  }
                />
              );
            })}
          </PillField>
        ) : null}

        {labels.length > 0 ? (
          <PillField title={t("filter.labels")} multiple compact={compact} theme={theme}>
            <Pill
              role="checkbox"
              label={t("filter.allLabels")}
              active={filters.labels.length === 0}
              accessibilityLabel={`${t("filter.labels")}: ${t("filter.allLabels")}`}
              theme={theme}
              onPress={() => onChangeFilters({ ...filters, labels: [] })}
            />
            {labels.map((label) => {
              const active = filters.labels.includes(label);
              const color = labelColors?.get(label);
              if (!color) {
                return (
                  <Pill
                    key={label}
                    role="checkbox"
                    label={label}
                    active={active}
                    accessibilityLabel={`${t("filter.labels")}: ${label}`}
                    theme={theme}
                    onPress={() =>
                      onChangeFilters({ ...filters, labels: toggleListValue(filters.labels, label) })
                    }
                  />
                );
              }
              const palette = labelPillColors(color, dark, active);
              return (
                <Pressable
                  key={label}
                  accessibilityRole="checkbox"
                  aria-checked={active}
                  accessibilityLabel={`${t("filter.labels")}: ${label}`}
                  hitSlop={3}
                  onPress={() =>
                    onChangeFilters({ ...filters, labels: toggleListValue(filters.labels, label) })
                  }
                  style={pressable(theme, {
                    minHeight: TOUCH ? 32 : 28,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 11,
                    paddingVertical: 4,
                    borderRadius: RADIUS.pill,
                    borderWidth: 1,
                    borderColor: palette.border,
                    backgroundColor: palette.background,
                    maxWidth: "100%",
                  })}
                >
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: palette.foreground,
                    }}
                  />
                  <Text
                    style={{
                      color: palette.foreground,
                      fontSize: textSize(theme),
                      flexShrink: 1,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </PillField>
        ) : null}

        {hasPinnedWorkspaces || filters.pinnedOnly ? (
          <ToggleRow
            label={t("filter.pinnedOnly")}
            value={filters.pinnedOnly}
            theme={theme}
            onToggle={() => onChangeFilters({ ...filters, pinnedOnly: !filters.pinnedOnly })}
          />
        ) : null}

        {countModalFilters(filters) > 0 ? (
          <ResetButton
            icon="FilterX"
            label={t("filter.clearFilters")}
            theme={theme}
            onPress={onClearFilters}
          />
        ) : null}
      </Modal.Content>
    </Modal>
  );
});
