import type { PluginHostProps } from "@getpaseo/plugin/client";
import { Icon, TextInput as HostTextInput } from "@getpaseo/plugin/client/ui";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextInput as NativeTextInput,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type PressableStateCallbackType,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import { veil } from "../shared/veil";

type Theme = PluginHostProps["theme"];

const Input = HostTextInput ?? NativeTextInput;

function hasCoarsePointer(): boolean {
  const { matchMedia } = globalThis as {
    matchMedia?: (query: string) => { readonly matches: boolean };
  };
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

/** Fingers rather than a mouse: the native apps, and a browser on a phone or tablet. */
export const TOUCH = Platform.OS !== "web" || hasCoarsePointer();

/** Sizes shared with Sidebar+ and matched to Paseo's own controls. */
export const CONTROL_SIZE = TOUCH ? 36 : 28;
/** Height that reacts to a press, larger than what is drawn on touch screens. */
export const PRESS_SIZE = TOUCH ? 44 : 28;
export const CONTROL_HIT_SLOP = (PRESS_SIZE - CONTROL_SIZE) / 2;
/** Icon alone in a button. */
export const CONTROL_ICON = TOUCH ? 20 : 16;
/** Icon beside text. */
export const LINE_ICON = 14;
/** Chevrons and small hints. */
export const HINT_ICON = 12;

export const RADIUS = { button: 6, box: 8, pill: 999 } as const;

/** Main text of a row or a pane. */
export const titleSize = (theme: Theme) => theme.fontSize?.base ?? 14;
/** Everything else: details, labels, buttons. */
export const textSize = (theme: Theme) => theme.fontSize?.sm ?? 12;

type PressState = PressableStateCallbackType & { readonly hovered?: boolean };

/** Same strengths as Sidebar+, measured on Paseo's own buttons. At rest, keeps the style's own background. */
function feedbackStyle(theme: Theme, state: PressState, active = false): ViewStyle | null {
  const strength = state.pressed ? 0.12 : active ? (state.hovered ? 0.1 : 0.08) : state.hovered ? 0.06 : 0;
  return strength === 0
    ? null
    : { backgroundColor: veil(theme.colors.foreground, strength, theme.colors.surface2) };
}

/** Style of a pressable row, card, or pill, with its hover, chosen, and pressed backgrounds. */
export function pressable(theme: Theme, style: StyleProp<ViewStyle>, active = false) {
  return (state: PressState): StyleProp<ViewStyle> => [style, feedbackStyle(theme, state, active)];
}

export function StatusDot({
  color,
  accessibilityLabel,
  style,
}: {
  color: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[{ width: 6, height: 6, borderRadius: 3, flexShrink: 0, backgroundColor: color }, style]}
    />
  );
}

/** Keeps an icon at its size when the text beside it is too long. */
export function LineIcon({ children }: { children: ReactNode }) {
  return <View style={{ flexShrink: 0 }}>{children}</View>;
}

/** Square icon button. With `label`, the text sits beside the icon and the button grows. */
export function IconButton({
  icon,
  title,
  theme,
  color,
  selected = false,
  label,
  iconSize = CONTROL_ICON,
  role = "button",
  state,
  disabled = false,
  children,
  onPress,
}: {
  icon: string;
  title: string;
  theme: Theme;
  color?: string;
  /** A switch that is on, or a filter in use. */
  selected?: boolean;
  label?: { readonly text: string; readonly color: string } | null;
  iconSize?: number;
  role?: AccessibilityRole;
  state?: AccessibilityState;
  disabled?: boolean;
  /** Badges drawn over the button. */
  children?: ReactNode;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={disabled ? { ...state, disabled } : state}
      accessibilityLabel={title}
      {...({ title } as object)}
      disabled={disabled}
      style={{
        height: PRESS_SIZE,
        flexShrink: 0,
        justifyContent: "center",
        borderRadius: RADIUS.button,
        opacity: disabled ? 0.35 : 1,
      }}
      onPress={onPress}
    >
      {(press: PressState) => (
        <View
          style={[
            {
              minWidth: CONTROL_SIZE,
              height: CONTROL_SIZE,
              paddingHorizontal: label ? 8 : 0,
              borderRadius: RADIUS.button,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
            },
            disabled ? null : feedbackStyle(theme, press, selected),
          ]}
        >
          <Icon name={icon} size={iconSize} color={color ?? theme.colors.foregroundMuted} />
          {label ? (
            <Text style={{ color: label.color, fontSize: textSize(theme) }}>{label.text}</Text>
          ) : null}
          {children}
        </View>
      )}
    </Pressable>
  );
}

/** Text button. `small` fits inside a card or a banner. */
export function ActionButton({
  label,
  icon,
  theme,
  variant = "primary",
  small = false,
  grow = false,
  busy = false,
  disabled = false,
  style,
  onPress,
}: {
  label: string;
  icon?: string;
  theme: Theme;
  variant?: "primary" | "secondary";
  small?: boolean;
  grow?: boolean;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress(): void;
}) {
  const primary = variant === "primary";
  const color = primary ? theme.colors.accentForeground : theme.colors.foreground;
  const base: ViewStyle = {
    minHeight: small ? CONTROL_SIZE : PRESS_SIZE + (TOUCH ? 0 : 8),
    flexGrow: grow ? 1 : 0,
    flexShrink: small ? 0 : 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: small ? 10 : 14,
    borderRadius: small ? RADIUS.button : RADIUS.box,
    borderWidth: 1,
    borderColor: primary ? theme.colors.accent : theme.colors.border,
    backgroundColor: primary ? theme.colors.accent : theme.colors.surface1,
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={small ? CONTROL_HIT_SLOP : 0}
      style={(press: PressState) => [
        base,
        disabled
          ? { opacity: 0.5 }
          : primary
            ? { opacity: press.pressed ? 0.75 : press.hovered ? 0.9 : 1 }
            : feedbackStyle(theme, press),
        style,
      ]}
      onPress={onPress}
    >
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : icon ? (
        <Icon name={icon} size={LINE_ICON} color={color} />
      ) : null}
      <Text style={{ color, fontSize: textSize(theme), flexShrink: 1, textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** The browser outlines the bare input; the ring belongs around the whole field instead. */
const noOutline = (Platform.OS === "web" ? { outlineStyle: "none", outlineWidth: 0 } : {}) as TextStyle;

function fieldStyle(theme: Theme, focused: boolean): ViewStyle {
  return {
    borderRadius: RADIUS.box,
    borderWidth: 1,
    borderColor: focused ? theme.colors.accent : theme.colors.border,
    backgroundColor: theme.colors.surface1,
    ...(focused && Platform.OS === "web"
      ? ({ boxShadow: `0 0 0 1px ${theme.colors.accent}` } as object)
      : null),
  };
}

/** Single-line search with its icon and clear button inside the field. */
export function SearchField({
  value,
  clearLabel,
  theme,
  style,
  onChangeText,
  ...input
}: Pick<
  TextInputProps,
  "placeholder" | "autoFocus" | "returnKeyType" | "onSubmitEditing" | "accessibilityLabel"
> & {
  value: string;
  clearLabel: string;
  theme: Theme;
  style?: StyleProp<ViewStyle>;
  onChangeText(text: string): void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        fieldStyle(theme, focused),
        {
          height: TOUCH ? 44 : 36,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingLeft: 10,
          paddingRight: value ? 3 : 10,
        },
        style,
      ]}
    >
      <Icon name="Search" size={LINE_ICON} color={theme.colors.foregroundMuted} />
      <Input
        {...input}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholderTextColor={theme.colors.foregroundMuted}
        autoCorrect={false}
        autoCapitalize="none"
        style={[
          {
            flex: 1,
            minWidth: 0,
            alignSelf: "stretch",
            paddingVertical: 0,
            color: theme.colors.foreground,
            fontSize: titleSize(theme),
          },
          noOutline,
        ]}
      />
      {value ? (
        <IconButton
          icon="X"
          title={clearLabel}
          iconSize={LINE_ICON}
          theme={theme}
          onPress={() => onChangeText("")}
        />
      ) : null}
    </View>
  );
}

/** Multi-line message editor. */
export function MessageEditor({
  minHeight,
  maxHeight,
  theme,
  ...input
}: Pick<
  TextInputProps,
  "value" | "onChangeText" | "onKeyPress" | "placeholder" | "accessibilityLabel"
> & {
  minHeight: number;
  maxHeight: number;
  theme: Theme;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Input
      {...input}
      multiline
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      placeholderTextColor={theme.colors.foregroundMuted}
      style={[
        fieldStyle(theme, focused) as TextStyle,
        {
          minHeight,
          maxHeight,
          paddingHorizontal: 10,
          paddingVertical: 9,
          color: theme.colors.foreground,
          fontSize: textSize(theme),
          textAlignVertical: "top",
        },
        noOutline,
      ]}
    />
  );
}
