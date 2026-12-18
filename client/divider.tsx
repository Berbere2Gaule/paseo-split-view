import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useMemo, useRef, useState } from "react";
import { PanResponder, Platform, Pressable, View, type ViewStyle } from "react-native";
import { DEFAULT_RATIO, MAX_RATIO, MIN_RATIO } from "../shared/settings";
import { useSplitTranslation } from "./i18n";
import { setRatio } from "./store";

type Theme = PluginScreenProps["theme"];

const isTouch = Platform.OS !== "web";

/** Narrowest a conversation may get while dragging the divider, in px. */
const MIN_PANE_WIDTH = 300;
export const DIVIDER_WIDTH = isTouch ? 16 : 10;
export const SWAP_SIZE = 24;

const resizeCursor: ViewStyle | null =
  Platform.OS === "web" ? ({ cursor: "col-resize" } as unknown as ViewStyle) : null;

export function clampForWidth(ratio: number, width: number): number {
  const edge = width > 0 ? Math.min(0.5, Math.max(MIN_RATIO, MIN_PANE_WIDTH / width)) : MIN_RATIO;
  return Math.min(Math.max(ratio, edge), Math.min(MAX_RATIO, 1 - edge));
}

/**
 * The vertical separator between the two conversations. Drag it to resize, or double-click /
 * double-tap it to reset to 50/50.
 */
export function Divider({ ratio, width, theme }: { ratio: number; width: number; theme: Theme }) {
  const { t } = useSplitTranslation();
  const [dragging, setDragging] = useState(false);
  const ratioRef = useRef(ratio);
  const widthRef = useRef(width);
  ratioRef.current = ratio;
  widthRef.current = width;
  const start = useRef(ratio);
  const lastTap = useRef(0);

  const styles = useMemo(
    () => ({
      divider: {
        width: DIVIDER_WIDTH,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: theme.colors.surface0,
      },
      line: {
        width: 1,
        flex: 1,
        backgroundColor: theme.colors.border,
      },
      lineActive: {
        width: 2,
        flex: 1,
        backgroundColor: theme.colors.accent,
      },
      grip: {
        position: "absolute" as const,
        width: 4,
        height: 36,
        borderRadius: 2,
        backgroundColor: theme.colors.foregroundMuted,
        opacity: 0.35,
      },
      gripActive: {
        position: "absolute" as const,
        width: 4,
        height: 44,
        borderRadius: 2,
        backgroundColor: theme.colors.accent,
        opacity: 1,
      },
    }),
    [theme],
  );

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          start.current = ratioRef.current;
          setDragging(true);
        },
        onPanResponderMove: (_event, gesture) => {
          const total = widthRef.current;
          if (total > 0) setRatio(clampForWidth(start.current + gesture.dx / total, total));
        },
        onPanResponderRelease: (_event, gesture) => {
          setDragging(false);
          if (Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3) return;
          const now = Date.now();
          if (now - lastTap.current < 350) {
            setRatio(DEFAULT_RATIO);
            lastTap.current = 0;
          } else {
            lastTap.current = now;
          }
        },
        onPanResponderTerminate: () => setDragging(false),
      }),
    [],
  );

  const step = (delta: number) => setRatio(clampForWidth(ratioRef.current + delta, widthRef.current));

  return (
    <View
      {...responder.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t("divider.label")}
      accessibilityHint={t("divider.hint")}
      accessibilityValue={{ text: t("divider.value", { percent: Math.round(ratio * 100) }) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }, { name: "activate" }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "increment") step(0.05);
        else if (event.nativeEvent.actionName === "decrement") step(-0.05);
        else setRatio(DEFAULT_RATIO);
      }}
      style={[styles.divider, resizeCursor]}
    >
      <View style={dragging ? styles.lineActive : styles.line} />
      <View style={dragging ? styles.gripActive : styles.grip} />
    </View>
  );
}

/** Circular swap button positioned directly on the seam between the two conversation headers. */
export function SwapButton({
  ratio,
  width,
  theme,
  onSwap,
}: {
  ratio: number;
  width: number;
  theme: Theme;
  onSwap(): void;
}) {
  const { t } = useSplitTranslation();
  const left = Math.round((width - DIVIDER_WIDTH) * ratio + DIVIDER_WIDTH / 2 - SWAP_SIZE / 2);
  const label = t("slot.swap");

  const style = useMemo(
    () => ({
      position: "absolute" as const,
      top: 11,
      width: SWAP_SIZE,
      height: SWAP_SIZE,
      borderRadius: SWAP_SIZE / 2,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      backgroundColor: theme.colors.surface1,
      borderWidth: 1,
      borderColor: theme.colors.border,
      zIndex: 10,
    }),
    [theme],
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...({ title: label } as object)}
      hitSlop={6}
      style={[style, { left }]}
      onPress={onSwap}
    >
      <Icon name="ArrowLeftRight" size={12} color={theme.colors.foregroundMuted} />
    </Pressable>
  );
}
