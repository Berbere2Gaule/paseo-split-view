import type { PluginHostProps, PluginHostSummary } from "@getpaseo/plugin/client";
import { Icon, Modal, ProviderIcon } from "@getpaseo/plugin/client/ui";
import { memo, useMemo, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import {
  DEFAULT_PICKER_PREFS,
  type GroupBy,
  type PeriodFilter,
  type PickerPrefs,
  type ProjectOption,
  type SortBy,
} from "../shared/settings";
import type { Translate } from "./i18n";
import { isHostOffline, type SidebarHostStyle } from "./status";
import { samePickerPrefs } from "./store";

type Theme = PluginHostProps["theme"];

export type StatusFilter = "all" | "active" | "attention";
export type { PeriodFilter };

export interface PickerFilterState {
  hostId: string | null;
  project: string | null;
  provider: string | null;
  status: StatusFilter;
  period: PeriodFilter;
  pinnedOnly: boolean;
}

export interface ProviderFilterOption {
  readonly id: string;
  readonly label: string;
  readonly hostId?: string;
}

export const DEFAULT_FILTER_STATE: PickerFilterState = {
  hostId: null,
  project: null,
  provider: null,
  status: "all",
  period: "all",
  pinnedOnly: false,
};

export function countSessionFilters(
  filters: PickerFilterState,
  multiHost: boolean,
): number {
  let count = 0;
  if (multiHost && filters.hostId) count++;
  if (filters.project) count++;
  if (filters.provider) count++;
  if (filters.status !== "all") count++;
  if (filters.period !== "all") count++;
  if (filters.pinnedOnly) count++;
  return count;
}

export function countActiveFilters(
  filters: PickerFilterState,
  prefs: PickerPrefs,
  multiHost: boolean,
): number {
  let count = countSessionFilters(filters, multiHost);
  if (!prefs.showSubagents) count++;
  return count;
}

export function normalizeGroupBy(groupBy: GroupBy, multiHost: boolean): GroupBy {
  if (groupBy === "host" && !multiHost) return "none";
  return groupBy;
}

export function hasCustomDisplay(prefs: PickerPrefs, multiHost: boolean): boolean {
  const effectiveGroupBy = normalizeGroupBy(prefs.groupBy, multiHost);
  const effectiveGroupSortBy =
    effectiveGroupBy === "none" ? DEFAULT_PICKER_PREFS.groupSortBy : prefs.groupSortBy;
  return !samePickerPrefs(
    { ...prefs, groupBy: effectiveGroupBy, groupSortBy: effectiveGroupSortBy },
    DEFAULT_PICKER_PREFS,
  );
}

const hasModal = typeof Modal === "function";
const hasProviderIcon = typeof ProviderIcon === "function";

function Pill({
  label,
  active,
  dotColor,
  icon,
  theme,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  active: boolean;
  dotColor?: string;
  icon?: ReactNode;
  theme: Theme;
  onPress(): void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel ?? label}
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
      {dotColor ? (
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dotColor }} />
      ) : null}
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

function ToggleRow({
  label,
  value,
  theme,
  onToggle,
}: {
  label: string;
  value: boolean;
  theme: Theme;
  onToggle(): void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      onPress={onToggle}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 10,
        paddingHorizontal: 2,
        gap: 12,
      }}
    >
      <Text style={{ flex: 1, color: theme.colors.foreground, fontSize: theme.fontSize?.base ?? 14 }}>
        {label}
      </Text>
      <View
        style={{
          width: 38,
          height: 22,
          borderRadius: 11,
          padding: 2,
          justifyContent: "center",
          backgroundColor: value ? theme.colors.accent : theme.colors.surface2,
          borderWidth: 1,
          borderColor: value ? theme.colors.accent : theme.colors.border,
          alignItems: value ? "flex-end" : "flex-start",
        }}
      >
        <View
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: value
              ? (theme.colors.accentForeground ?? theme.colors.foreground)
              : theme.colors.foregroundMuted,
          }}
        />
      </View>
    </Pressable>
  );
}

export const PickerFiltersModal = memo(function PickerFiltersModal({
  open,
  onOpenChange,
  theme,
  t,
  hosts,
  hostStyles,
  multiHost,
  projects,
  pinnedProjects,
  hasPinnedWorkspaces = false,
  providers,
  filters,
  prefs,
  onChangeFilters,
  onChangePrefs,
  onClearFilters,
  onResetDisplay,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  theme: Theme;
  t: Translate;
  hosts: readonly PluginHostSummary[];
  hostStyles?: ReadonlyMap<string, SidebarHostStyle>;
  multiHost: boolean;
  projects: readonly ProjectOption[];
  pinnedProjects?: ReadonlySet<string>;
  hasPinnedWorkspaces?: boolean;
  providers: readonly ProviderFilterOption[];
  filters: PickerFilterState;
  prefs: PickerPrefs;
  onChangeFilters(next: PickerFilterState): void;
  onChangePrefs(patch: Partial<PickerPrefs>): void;
  onClearFilters(): void;
  onResetDisplay(): void;
}) {
  const styles = useMemo(
    () => ({
      sectionTitle: {
        color: theme.colors.foregroundMuted,
        fontSize: theme.fontSize?.sm ?? 12,
        marginBottom: 8,
      },
      fieldLabel: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
        marginBottom: 6,
      },
      group: {
        marginBottom: 14,
      },
      pills: {
        flexDirection: "row" as const,
        flexWrap: "wrap" as const,
        gap: 6,
      },
      divider: {
        height: 1,
        backgroundColor: theme.colors.border,
        marginVertical: 12,
      },
      resetBtn: {
        marginTop: 8,
        paddingVertical: 9,
        paddingHorizontal: 14,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        alignItems: "center" as const,
        flexDirection: "row" as const,
        justifyContent: "center" as const,
        gap: 6,
      },
      resetText: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
        flexShrink: 1,
        textAlign: "center" as const,
      },
    }),
    [theme],
  );

  if (!hasModal || !open) return null;

  const hasFiltersToClear = countSessionFilters(filters, multiHost) > 0;
  const hasDisplayToReset = hasCustomDisplay(prefs, multiHost);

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

  const groupOptions: readonly { value: GroupBy; label: string }[] = multiHost
    ? [
        { value: "none", label: t("filter.groupNone") },
        { value: "project", label: t("filter.groupProject") },
        { value: "host", label: t("filter.groupHost") },
      ]
    : [
        { value: "none", label: t("filter.groupNone") },
        { value: "project", label: t("filter.groupProject") },
      ];

  const sortOptions: readonly { value: SortBy; label: string }[] = [
    { value: "recent", label: t("filter.sortRecent") },
    { value: "urgency", label: t("filter.sortUrgency") },
    { value: "title", label: t("filter.sortTitle") },
  ];

  const effectiveGroupBy = normalizeGroupBy(prefs.groupBy, multiHost);
  const groupSortTitle =
    effectiveGroupBy === "host" ? t("filter.sortHosts") : t("filter.sortProjects");
  const conversationSortTitle =
    effectiveGroupBy === "none" ? t("filter.sortBy") : t("filter.sortConversations");

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("filter.modalTitle")}
      icon={<Icon name="Settings2" size={16} color={theme.colors.foreground} />}
    >
      <Modal.Content>
        <Text style={styles.sectionTitle}>{t("filter.sectionFilters")}</Text>

        {multiHost ? (
          <View style={styles.group}>
            <Text style={styles.fieldLabel}>{t("filter.device")}</Text>
            <View style={styles.pills}>
              <Pill
                label={t("common.allHosts")}
                active={filters.hostId === null}
                theme={theme}
                accessibilityLabel={t("picker.filterAllHostsLabel")}
                onPress={() => onChangeFilters({ ...filters, hostId: null, project: null })}
              />
              {hosts.map((h) => {
                const active = filters.hostId === h.serverId;
                const label = h.label || h.serverId;
                const offline = isHostOffline(h.status);
                const hostStyle = hostStyles?.get(h.serverId) ?? null;
                const dotColor = offline
                  ? theme.colors.statusDanger
                  : h.status === "online"
                    ? theme.colors.accent
                    : theme.colors.border;
                return (
                  <Pill
                    key={h.serverId}
                    label={label}
                    active={active}
                    dotColor={hostStyle ? undefined : dotColor}
                    icon={
                      hostStyle ? (
                        <Icon
                          name={hostStyle.icon}
                          size={13}
                          color={offline ? theme.colors.statusDanger : hostStyle.color}
                        />
                      ) : undefined
                    }
                    theme={theme}
                    accessibilityLabel={t("picker.filterHostLabel", { host: label })}
                    onPress={() =>
                      onChangeFilters({
                        ...filters,
                        hostId: active ? null : h.serverId,
                        project: null,
                      })
                    }
                  />
                );
              })}
            </View>
          </View>
        ) : null}

        {projects.length > 0 ? (
          <View style={styles.group}>
            <Text style={styles.fieldLabel}>{t("filter.project")}</Text>
            <View style={styles.pills}>
              <Pill
                label={t("filter.allProjects")}
                active={filters.project === null}
                theme={theme}
                onPress={() => onChangeFilters({ ...filters, project: null })}
              />
              {projects.map((project) => {
                const active = filters.project === project.key;
                const pinned = Boolean(pinnedProjects?.has(project.key));
                return (
                  <Pill
                    key={project.key}
                    label={project.label}
                    active={active}
                    icon={
                      pinned ? (
                        <Icon
                          name="Pin"
                          size={11}
                          color={active ? theme.colors.foreground : theme.colors.accent}
                        />
                      ) : undefined
                    }
                    theme={theme}
                    onPress={() =>
                      onChangeFilters({
                        ...filters,
                        project: active ? null : project.key,
                      })
                    }
                  />
                );
              })}
            </View>
          </View>
        ) : null}

        {providers.length > 1 ? (
          <View style={styles.group}>
            <Text style={styles.fieldLabel}>{t("filter.provider")}</Text>
            <View style={styles.pills}>
              <Pill
                label={t("filter.allProviders")}
                active={filters.provider === null}
                theme={theme}
                onPress={() => onChangeFilters({ ...filters, provider: null })}
              />
              {providers.map((provider) => {
                const active = filters.provider === provider.id;
                return (
                  <Pill
                    key={provider.id}
                    label={provider.label}
                    active={active}
                    icon={
                      hasProviderIcon ? (
                        <ProviderIcon
                          provider={provider.id}
                          hostId={provider.hostId}
                          size={13}
                          color={active ? theme.colors.foreground : theme.colors.foregroundMuted}
                        />
                      ) : undefined
                    }
                    theme={theme}
                    onPress={() =>
                      onChangeFilters({
                        ...filters,
                        provider: active ? null : provider.id,
                      })
                    }
                  />
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.group}>
          <Text style={styles.fieldLabel}>{t("filter.status")}</Text>
          <View style={styles.pills}>
            {statusOptions.map((opt) => (
              <Pill
                key={opt.value}
                label={opt.label}
                active={filters.status === opt.value}
                accessibilityLabel={`${t("filter.status")}: ${opt.label}`}
                theme={theme}
                onPress={() => onChangeFilters({ ...filters, status: opt.value })}
              />
            ))}
            {hasPinnedWorkspaces || filters.pinnedOnly ? (
              <Pill
                label={t("filter.pinnedOnly")}
                active={filters.pinnedOnly}
                icon={
                  <Icon
                    name="Pin"
                    size={12}
                    color={filters.pinnedOnly ? theme.colors.foreground : theme.colors.accent}
                  />
                }
                theme={theme}
                onPress={() => onChangeFilters({ ...filters, pinnedOnly: !filters.pinnedOnly })}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.fieldLabel}>{t("filter.period")}</Text>
          <View style={styles.pills}>
            {periodOptions.map((opt) => (
              <Pill
                key={opt.value}
                label={opt.label}
                active={filters.period === opt.value}
                accessibilityLabel={`${t("filter.period")}: ${opt.label}`}
                theme={theme}
                onPress={() => onChangeFilters({ ...filters, period: opt.value })}
              />
            ))}
          </View>
        </View>

        {hasFiltersToClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("filter.clearFilters")}
            style={styles.resetBtn}
            onPress={onClearFilters}
          >
            <Icon name="FilterX" size={14} color={theme.colors.foregroundMuted} />
            <Text style={styles.resetText}>{t("filter.clearFilters")}</Text>
          </Pressable>
        ) : null}

        <View style={styles.divider} />
        <Text style={styles.sectionTitle}>{t("filter.sectionDisplay")}</Text>

        <View style={styles.group}>
          <Text style={styles.fieldLabel}>{t("filter.groupBy")}</Text>
          <View style={styles.pills}>
            {groupOptions.map((opt) => (
              <Pill
                key={opt.value}
                label={opt.label}
                active={effectiveGroupBy === opt.value}
                theme={theme}
                onPress={() => onChangePrefs({ groupBy: opt.value })}
              />
            ))}
          </View>
        </View>

        {effectiveGroupBy !== "none" ? (
          <View style={styles.group}>
            <Text style={styles.fieldLabel}>{groupSortTitle}</Text>
            <View style={styles.pills}>
              {sortOptions.map((opt) => (
                <Pill
                  key={opt.value}
                  label={opt.label}
                  active={prefs.groupSortBy === opt.value}
                  accessibilityLabel={`${groupSortTitle}: ${opt.label}`}
                  theme={theme}
                  onPress={() => onChangePrefs({ groupSortBy: opt.value })}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.group}>
          <Text style={styles.fieldLabel}>{conversationSortTitle}</Text>
          <View style={styles.pills}>
            {sortOptions.map((opt) => (
              <Pill
                key={opt.value}
                label={opt.label}
                active={prefs.sortBy === opt.value}
                accessibilityLabel={`${conversationSortTitle}: ${opt.label}`}
                theme={theme}
                onPress={() => onChangePrefs({ sortBy: opt.value })}
              />
            ))}
          </View>
        </View>

        <ToggleRow
          label={t("filter.showSubagents")}
          value={prefs.showSubagents}
          theme={theme}
          onToggle={() => onChangePrefs({ showSubagents: !prefs.showSubagents })}
        />
        <ToggleRow
          label={t("filter.showPreview")}
          value={prefs.showPreview}
          theme={theme}
          onToggle={() => onChangePrefs({ showPreview: !prefs.showPreview })}
        />
        <ToggleRow
          label={t("filter.showTimestamps")}
          value={prefs.showTimestamps}
          theme={theme}
          onToggle={() => onChangePrefs({ showTimestamps: !prefs.showTimestamps })}
        />

        {hasDisplayToReset ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("filter.resetDisplay")}
            style={styles.resetBtn}
            onPress={onResetDisplay}
          >
            <Icon name="RotateCcw" size={14} color={theme.colors.foregroundMuted} />
            <Text style={styles.resetText}>{t("filter.resetDisplay")}</Text>
          </Pressable>
        ) : null}
      </Modal.Content>
    </Modal>
  );
});
