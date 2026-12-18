import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";
import {
  COMPOSER_MODE_VALUES,
  DEFAULT_COMPOSER_MODE,
  DEFAULT_ORIENTATION,
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  GROUP_BY_VALUES,
  MAX_RATIO,
  MIN_RATIO,
  ORIENTATION_VALUES,
  SORT_BY_VALUES,
} from "./logic";

export {
  COMPOSER_MODE_VALUES,
  DEFAULT_COMPOSER_MODE,
  DEFAULT_COMPOSER_MODES,
  DEFAULT_ORIENTATION,
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  GROUP_BY_VALUES,
  MAX_RATIO,
  MIN_RATIO,
  ORIENTATION_VALUES,
  SORT_BY_VALUES,
  type ComposerMode,
  type ComposerModes,
  type GroupBy,
  type PickerPrefs,
  type SortBy,
  type SplitOrientation,
} from "./logic";

/** The split view as this device last left it: conversations, split ratio, layout, and picker prefs. */
export const layoutSettings = defineSettings({
  id: "layout",
  scope: "device",
  version: 1,
  schema: z.object({
    left: z.string().nullable().default(null),
    leftHost: z.string().nullable().default(null),
    right: z.string().nullable().default(null),
    rightHost: z.string().nullable().default(null),
    ratio: z.number().min(MIN_RATIO).max(MAX_RATIO).default(DEFAULT_RATIO),
    orientation: z.enum(ORIENTATION_VALUES).default(DEFAULT_ORIENTATION),
    // .catch: a mode saved by an older version (such as "simple") falls back to the full composer.
    leftComposer: z.enum(COMPOSER_MODE_VALUES).catch(DEFAULT_COMPOSER_MODE),
    rightComposer: z.enum(COMPOSER_MODE_VALUES).catch(DEFAULT_COMPOSER_MODE),
    groupBy: z.enum(GROUP_BY_VALUES).default(DEFAULT_PICKER_PREFS.groupBy),
    sortBy: z.enum(SORT_BY_VALUES).default(DEFAULT_PICKER_PREFS.sortBy),
    showSubagents: z.boolean().default(DEFAULT_PICKER_PREFS.showSubagents),
    showPreview: z.boolean().default(DEFAULT_PICKER_PREFS.showPreview),
    showTimestamps: z.boolean().default(DEFAULT_PICKER_PREFS.showTimestamps),
  }),
});

export type LayoutSettings = z.infer<typeof layoutSettings.schema>;
