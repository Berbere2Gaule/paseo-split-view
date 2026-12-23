import type { PluginHostProps } from "@getpaseo/plugin/client";

type Theme = PluginHostProps["theme"];

/** Field, card, and submit styles shared by the modals that create a conversation. */
export function createFormStyles(theme: Theme) {
  return {
    group: { marginBottom: 14 },
    fieldLabel: {
      color: theme.colors.foreground,
      fontSize: theme.fontSize?.sm ?? 13,
      marginBottom: 6,
    },
    workspaceCard: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
      paddingHorizontal: 11,
      paddingVertical: 9,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface1,
    },
    workspaceBody: { flex: 1, minWidth: 0, gap: 2 },
    workspaceTitle: {
      flexShrink: 1,
      color: theme.colors.foreground,
      fontSize: theme.fontSize?.base ?? 14,
    },
    changeBtn: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface0,
    },
    changeBtnText: {
      color: theme.colors.foreground,
      fontSize: theme.fontSize?.sm ?? 12,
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
      fontSize: theme.fontSize?.sm ?? 13,
      flexShrink: 1,
    },
    moreBtn: {
      alignSelf: "flex-start" as const,
      marginTop: 6,
      paddingVertical: 4,
      paddingHorizontal: 2,
    },
    moreBtnText: {
      color: theme.colors.accent,
      fontSize: theme.fontSize?.sm ?? 12,
    },
    footer: {
      paddingTop: 12,
      borderTopWidth: 1,
      borderColor: theme.colors.border,
    },
    errorText: {
      color: theme.colors.statusDanger,
      fontSize: theme.fontSize?.sm ?? 12,
      marginBottom: 10,
    },
    submitBtn: {
      marginTop: 4,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 8,
      backgroundColor: theme.colors.accent,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      gap: 6,
    },
    submitBtnDisabled: { opacity: 0.5 },
    submitText: {
      color: theme.colors.accentForeground,
      fontSize: theme.fontSize?.sm ?? 13,
      flexShrink: 1,
      textAlign: "center" as const,
    },
  };
}
