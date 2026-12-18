import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";
import {
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  GROUP_BY_VALUES,
  MAX_RATIO,
  MIN_RATIO,
  SORT_BY_VALUES,
} from "./logic";

export {
  DEFAULT_PICKER_PREFS,
  DEFAULT_RATIO,
  GROUP_BY_VALUES,
  MAX_RATIO,
  MIN_RATIO,
  SORT_BY_VALUES,
  type GroupBy,
  type PickerPrefs,
  type SortBy,
} from "./logic";

/** The split view as this device last left it: conversations, split ratio, and picker display prefs. */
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
    groupBy: z.enum(GROUP_BY_VALUES).default(DEFAULT_PICKER_PREFS.groupBy),
    sortBy: z.enum(SORT_BY_VALUES).default(DEFAULT_PICKER_PREFS.sortBy),
    showSubagents: z.boolean().default(DEFAULT_PICKER_PREFS.showSubagents),
    showPreview: z.boolean().default(DEFAULT_PICKER_PREFS.showPreview),
    showTimestamps: z.boolean().default(DEFAULT_PICKER_PREFS.showTimestamps),
  }),
});

export type LayoutSettings = z.infer<typeof layoutSettings.schema>;
