import type { PluginHostProps } from "@getpaseo/plugin/client";
import { RADIUS, textSize, titleSize } from "./ui";

type Theme = PluginHostProps["theme"];

/** Field, card, and submit styles shared by the modals that create a conversation. */
export function createFormStyles(theme: Theme) {
  return {
    group: { marginBottom: 14 },
    fieldLabel: {
      color: theme.colors.foreground,
      fontSize: textSize(theme),
      marginBottom: 6,
    },
    workspaceCard: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
      paddingHorizontal: 11,
      paddingVertical: 9,
      borderRadius: RADIUS.box,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface1,
    },
    workspaceBody: { flex: 1, minWidth: 0, gap: 2 },
    workspaceTitle: {
      flexShrink: 1,
      color: theme.colors.foreground,
      fontSize: titleSize(theme),
    },
    pills: {
      flexDirection: "row" as const,
      flexWrap: "wrap" as const,
      gap: 6,
    },
    statusRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      paddingVertical: 6,
    },
    muted: {
      color: theme.colors.foregroundMuted,
      fontSize: textSize(theme),
      flexShrink: 1,
    },
    moreBtn: {
      alignSelf: "flex-start" as const,
      marginTop: 6,
      paddingVertical: 4,
      paddingHorizontal: 6,
      borderRadius: RADIUS.button,
    },
    moreBtnText: {
      color: theme.colors.accent,
      fontSize: textSize(theme),
    },
    footer: {
      paddingTop: 12,
      borderTopWidth: 1,
      borderColor: theme.colors.border,
    },
    errorText: {
      color: theme.colors.statusDanger,
      fontSize: textSize(theme),
      marginBottom: 10,
    },
  };
}
