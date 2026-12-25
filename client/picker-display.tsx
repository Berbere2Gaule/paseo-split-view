import type { PluginHostProps } from "@getpaseo/plugin/client";
import { Icon, Modal } from "@getpaseo/plugin/client/ui";
import { memo } from "react";
import { View } from "react-native";
import {
  DEFAULT_PICKER_PREFS,
  type GroupBy,
  type PickerPrefs,
  type SortBy,
} from "../shared/settings";
import type { Translate } from "./i18n";
import {
  modalContentStyle,
  Pill,
  PillField,
  pressedValue,
  ResetButton,
  ToggleRow,
} from "./picker-controls";

const hasModal = typeof Modal === "function";

export function normalizeGroupBy(
  groupBy: GroupBy,
  multiHost: boolean,
  hasActiveHostFilter = false,
): GroupBy {
  if (groupBy === "host" && (!multiHost || hasActiveHostFilter)) return "none";
  return groupBy;
}

function hasCustomDisplay(prefs: PickerPrefs, effectiveGroupBy: GroupBy): boolean {
  return (
    effectiveGroupBy !== DEFAULT_PICKER_PREFS.groupBy ||
    prefs.sortBy !== DEFAULT_PICKER_PREFS.sortBy ||
    prefs.showSubagents !== DEFAULT_PICKER_PREFS.showSubagents ||
    prefs.showPreview !== DEFAULT_PICKER_PREFS.showPreview ||
    prefs.showTimestamps !== DEFAULT_PICKER_PREFS.showTimestamps
  );
}

export function sortLabel(sortBy: SortBy, t: Translate): string {
  if (sortBy === "urgency") return t("filter.sortUrgency");
  if (sortBy === "title") return t("filter.sortTitle");
  return t("filter.sortRecent");
}

const SORT_OPTIONS: readonly SortBy[] = ["recent", "urgency", "title"];

/** Lasting choices about how the list is laid out. What the list contains lives in the filters. */
export const PickerDisplayModal = memo(function PickerDisplayModal({
  open,
  onOpenChange,
  theme,
  t,
  compact,
  multiHost,
  hasActiveHostFilter,
  prefs,
  onChangePrefs,
  onResetDisplay,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  theme: PluginHostProps["theme"];
  t: Translate;
  compact: boolean;
  multiHost: boolean;
  hasActiveHostFilter: boolean;
  prefs: PickerPrefs;
  onChangePrefs(patch: Partial<PickerPrefs>): void;
  onResetDisplay(): void;
}) {
  if (!hasModal || !open) return null;

  const effectiveGroupBy = normalizeGroupBy(prefs.groupBy, multiHost, hasActiveHostFilter);
  const groupOptions: { value: GroupBy; label: string }[] = [
    { value: "none", label: t("filter.groupNone") },
    { value: "project", label: t("filter.groupProject") },
  ];
  if (multiHost && !hasActiveHostFilter) {
    groupOptions.push({ value: "host", label: t("filter.groupHost") });
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("filter.displayLabel")}
      icon={<Icon name="ArrowDownWideNarrow" size={16} color={theme.colors.foreground} />}
    >
      <Modal.Content contentContainerStyle={modalContentStyle(compact)}>
        <PillField title={t("filter.sortBy")} compact={compact} theme={theme}>
          {SORT_OPTIONS.map((value) => (
            <Pill
              key={value}
              role="radio"
              label={sortLabel(value, t)}
              active={prefs.sortBy === value}
              accessibilityLabel={`${t("filter.sortBy")}: ${sortLabel(value, t)}`}
              theme={theme}
              onPress={() => {
                const next = pressedValue(prefs.sortBy, value, DEFAULT_PICKER_PREFS.sortBy);
                onChangePrefs({ sortBy: next, groupSortBy: next });
              }}
            />
          ))}
        </PillField>

        <PillField title={t("filter.groupBy")} compact={compact} theme={theme}>
          {groupOptions.map((opt) => (
            <Pill
              key={opt.value}
              role="radio"
              label={opt.label}
              active={effectiveGroupBy === opt.value}
              accessibilityLabel={`${t("filter.groupBy")}: ${opt.label}`}
              theme={theme}
              onPress={() =>
                onChangePrefs({
                  groupBy: pressedValue(effectiveGroupBy, opt.value, DEFAULT_PICKER_PREFS.groupBy),
                })
              }
            />
          ))}
        </PillField>

        <View style={{ height: 1, backgroundColor: theme.colors.border }} />

        <View>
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
        </View>

        {hasCustomDisplay(prefs, effectiveGroupBy) ? (
          <ResetButton
            icon="RotateCcw"
            label={t("filter.resetDisplay")}
            theme={theme}
            onPress={onResetDisplay}
          />
        ) : null}
      </Modal.Content>
    </Modal>
  );
});
