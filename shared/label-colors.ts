/**
 * Paseo 0.23.0 official workspace label palette and pill styling, matching
 * `paseo-dev/docs/design-scale.md` and `paseo-sidebar-plus`.
 */
export const WORKSPACE_LABEL_COLORS = [
  "violet",
  "sky",
  "emerald",
  "orange",
  "pink",
  "indigo",
  "teal",
  "red",
  "amber",
  "blue",
] as const;

export type WorkspaceLabelColorName = (typeof WORKSPACE_LABEL_COLORS)[number];

const LABEL_SHADES: Readonly<
  Record<WorkspaceLabelColorName, { readonly light: string; readonly dark: string }>
> = {
  violet: { light: "#6d49b5", dark: "#a392d5" },
  sky: { light: "#3d6985", dark: "#6aa6ce" },
  emerald: { light: "#3e6e5d", dark: "#6cae96" },
  orange: { light: "#845838", dark: "#cc8f64" },
  pink: { light: "#974168", dark: "#d87da3" },
  indigo: { light: "#5251c2", dark: "#9299d5" },
  teal: { light: "#3e6d6c", dark: "#6cacab" },
  red: { light: "#9c4243", dark: "#d88381" },
  amber: { light: "#716239", dark: "#b29d64" },
  blue: { light: "#39649e", dark: "#7ba1d5" },
};

export function isWorkspaceLabelColor(value: unknown): value is WorkspaceLabelColorName {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(LABEL_SHADES, value);
}

/** Resolves whether a Paseo theme is dark, preferring `theme.appearance` (Paseo 0.23+). */
export function isDarkAppearance(theme: {
  readonly appearance?: "light" | "dark";
  readonly colors: { readonly surface0: string };
}): boolean {
  if (theme.appearance === "dark") return true;
  if (theme.appearance === "light") return false;
  const match = /^#([\da-f]{6})$/i.exec(theme.colors.surface0.trim());
  if (!match) return true;
  const hex = match[1]!;
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

/** Foreground color for a Paseo label on light or dark themes. */
export function labelForeground(color: WorkspaceLabelColorName, dark: boolean): string {
  return LABEL_SHADES[color][dark ? "dark" : "light"];
}

export interface LabelPillColors {
  readonly foreground: string;
  readonly background: string;
  readonly border: string;
}

/**
 * Paseo 0.23.0 label pill colors: tinted background (12% light / 16% dark), borderless at rest,
 * thin colored border only when selected in a filter or dialog.
 */
export function labelPillColors(
  color: WorkspaceLabelColorName,
  dark: boolean,
  selected: boolean,
): LabelPillColors {
  const foreground = labelForeground(color, dark);
  return {
    foreground,
    background: `${foreground}${dark ? "29" : "1f"}`,
    border: selected ? foreground : "transparent",
  };
}
