import type { PluginHostProps } from "@getpaseo/plugin/client";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ActionButton, pressable, RADIUS, textSize, titleSize, TOUCH } from "./ui";

type Theme = PluginHostProps["theme"];

/** Pressing the pill that is already selected goes back to the default value. */
export function pressedValue<T>(current: T, pressed: T, fallback: T): T {
  return current === pressed ? fallback : pressed;
}

/** The gap is the only vertical spacing between blocks, so nothing adds up on phones. */
export function modalContentStyle(compact: boolean) {
  return {
    paddingHorizontal: compact ? 16 : 20,
    paddingVertical: compact ? 12 : 18,
    gap: compact ? 10 : 14,
  };
}

/** One titled line of pills. `multiple`: several can be on at once. */
export function PillField({
  title,
  multiple = false,
  compact,
  theme,
  children,
}: {
  title: string;
  multiple?: boolean;
  compact: boolean;
  theme: Theme;
  children: ReactNode;
}) {
  return (
    <View>
      <Text
        style={{
          color: theme.colors.foreground,
          fontSize: textSize(theme),
          marginBottom: compact ? 5 : 6,
        }}
      >
        {title}
      </Text>
      <View
        role={multiple ? "group" : "radiogroup"}
        aria-label={title}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
      >
        {children}
      </View>
    </View>
  );
}

export function Pill({
  role,
  label,
  active = false,
  icon,
  theme,
  onPress,
  accessibilityLabel,
}: {
  /** `radio` for a single choice, `checkbox` when several can be on, `button` for a plain action. */
  role: "radio" | "checkbox" | "button";
  label: string;
  active?: boolean;
  icon?: ReactNode;
  theme: Theme;
  onPress(): void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      aria-checked={role === "button" ? undefined : active}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={3}
      onPress={onPress}
      style={pressable(theme, {
        minHeight: TOUCH ? 32 : 28,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 11,
        paddingVertical: 4,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: active ? theme.colors.accent : theme.colors.border,
        backgroundColor: theme.colors.surface0,
        maxWidth: "100%",
      }, active)}
    >
      {icon ?? null}
      <Text
        style={{
          color: active ? theme.colors.foreground : theme.colors.foregroundMuted,
          fontSize: textSize(theme),
          flexShrink: 1,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ToggleRow({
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
      aria-checked={value}
      accessibilityLabel={label}
      onPress={onToggle}
      style={pressable(theme, {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 10,
        // The hover background reaches past the text, which stays aligned with the titles above.
        paddingHorizontal: 8,
        marginHorizontal: -8,
        borderRadius: RADIUS.box,
        gap: 12,
      })}
    >
      <Text style={{ flex: 1, color: theme.colors.foreground, fontSize: titleSize(theme) }}>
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

export function ResetButton({
  icon,
  label,
  theme,
  onPress,
}: {
  icon: string;
  label: string;
  theme: Theme;
  onPress(): void;
}) {
  return (
    <ActionButton variant="secondary" icon={icon} label={label} theme={theme} onPress={onPress} />
  );
}
