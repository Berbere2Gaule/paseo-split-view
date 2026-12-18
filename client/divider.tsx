import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useMemo, useRef, useState } from "react";
import { PanResponder, Platform, Pressable, View, type ViewStyle } from "react-native";
import { DEFAULT_RATIO, MAX_RATIO, MIN_RATIO, type SplitOrientation } from "../shared/settings";
import { useSplitTranslation } from "./i18n";
import { setRatio } from "./store";

type Theme = PluginScreenProps["theme"];

const isTouch = Platform.OS !== "web";

/** Narrowest / shortest a conversation may get while dragging the divider, in px. */
const MIN_PANE_WIDTH = 300;
const MIN_PANE_HEIGHT = isTouch ? 150 : 180;
export const DIVIDER_WIDTH = isTouch ? 16 : 10;
export const SWAP_SIZE = 24;

const colResizeCursor: ViewStyle | null =
  Platform.OS === "web" ? ({ cursor: "col-resize" } as unknown as ViewStyle) : null;
const rowResizeCursor: ViewStyle | null =
  Platform.OS === "web" ? ({ cursor: "row-resize" } as unknown as ViewStyle) : null;

export function clampForSize(
  ratio: number,
  size: number,
  orientation: SplitOrientation = "horizontal",
): number {
  const minPane = orientation === "vertical" ? MIN_PANE_HEIGHT : MIN_PANE_WIDTH;
  const edge = size > 0 ? Math.min(0.5, Math.max(MIN_RATIO, minPane / size)) : MIN_RATIO;
  return Math.min(Math.max(ratio, edge), Math.min(MAX_RATIO, 1 - edge));
}

export function clampForWidth(ratio: number, width: number): number {
  return clampForSize(ratio, width, "horizontal");
}

/**
 * The separator between the two conversations (vertical in side-by-side mode, horizontal when
 * stacked). Drag it to resize, or double-click / double-tap it to reset to 50/50.
 */
export function Divider({
  ratio,
  size,
  orientation = "horizontal",
  theme,
}: {
  ratio: number;
  size: number;
  orientation?: SplitOrientation;
  theme: Theme;
}) {
  const { t } = useSplitTranslation();
  const [dragging, setDragging] = useState(false);
  const ratioRef = useRef(ratio);
  const sizeRef = useRef(size);
  const orientationRef = useRef(orientation);
  ratioRef.current = ratio;
  sizeRef.current = size;
  orientationRef.current = orientation;
  const start = useRef(ratio);
  const lastTap = useRef(0);
  const isVertical = orientation === "vertical";

  const styles = useMemo(
    () => ({
      dividerHorizontal: {
        width: DIVIDER_WIDTH,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: theme.colors.surface0,
      },
      dividerVertical: {
        height: DIVIDER_WIDTH,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: theme.colors.surface0,
      },
      lineHorizontal: {
        width: 1,
        flex: 1,
        backgroundColor: theme.colors.border,
      },
      lineHorizontalActive: {
        width: 2,
        flex: 1,
        backgroundColor: theme.colors.accent,
      },
      lineVertical: {
        height: 1,
        width: "100%" as const,
        backgroundColor: theme.colors.border,
      },
      lineVerticalActive: {
        height: 2,
        width: "100%" as const,
        backgroundColor: theme.colors.accent,
      },
      gripHorizontal: {
        position: "absolute" as const,
        width: 4,
        height: 36,
        borderRadius: 2,
        backgroundColor: theme.colors.foregroundMuted,
        opacity: 0.35,
      },
      gripHorizontalActive: {
        position: "absolute" as const,
        width: 4,
        height: 44,
        borderRadius: 2,
        backgroundColor: theme.colors.accent,
        opacity: 1,
      },
      gripVertical: {
        position: "absolute" as const,
        width: 36,
        height: 4,
        borderRadius: 2,
        backgroundColor: theme.colors.foregroundMuted,
        opacity: 0.35,
      },
      gripVerticalActive: {
        position: "absolute" as const,
        width: 44,
        height: 4,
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
          const total = sizeRef.current;
          const axis = orientationRef.current;
          const delta = axis === "vertical" ? gesture.dy : gesture.dx;
          if (total > 0) setRatio(clampForSize(start.current + delta / total, total, axis));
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

  const step = (delta: number) =>
    setRatio(clampForSize(ratioRef.current + delta, sizeRef.current, orientationRef.current));

  const dividerStyle = isVertical ? styles.dividerVertical : styles.dividerHorizontal;
  const lineStyle = isVertical
    ? dragging
      ? styles.lineVerticalActive
      : styles.lineVertical
    : dragging
      ? styles.lineHorizontalActive
      : styles.lineHorizontal;
  const gripStyle = isVertical
    ? dragging
      ? styles.gripVerticalActive
      : styles.gripVertical
    : dragging
      ? styles.gripHorizontalActive
      : styles.gripHorizontal;

  return (
    <View
      {...responder.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t(isVertical ? "divider.labelVertical" : "divider.label")}
      accessibilityHint={t("divider.hint")}
      accessibilityValue={{
        text: t(isVertical ? "divider.valueVertical" : "divider.value", {
          percent: Math.round(ratio * 100),
        }),
      }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }, { name: "activate" }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "increment") step(0.05);
        else if (event.nativeEvent.actionName === "decrement") step(-0.05);
        else setRatio(DEFAULT_RATIO);
      }}
      style={[dividerStyle, isVertical ? rowResizeCursor : colResizeCursor]}
    >
      <View style={lineStyle} />
      <View style={gripStyle} />
    </View>
  );
}

export interface SeamAction {
  readonly icon: string;
  readonly title: string;
  readonly onPress: () => void;
}

const SEAM_GAP = 2;
const SEAM_PAD = 2;

/**
 * Controls for the split as a whole (swap the two sides, change the layout), centred on the seam
 * between the conversations. Per-conversation controls live in each conversation's header.
 */
export function SeamControls({
  ratio,
  width,
  height,
  orientation = "horizontal",
  theme,
  actions,
}: {
  ratio: number;
  width: number;
  height: number;
  orientation?: SplitOrientation;
  theme: Theme;
  actions: readonly SeamAction[];
}) {
  const isVertical = orientation === "vertical";

  const styles = useMemo(
    () => ({
      pill: {
        position: "absolute" as const,
        alignItems: "center" as const,
        gap: SEAM_GAP,
        padding: SEAM_PAD,
        borderRadius: SWAP_SIZE / 2 + SEAM_PAD,
        backgroundColor: theme.colors.surface1,
        borderWidth: 1,
        borderColor: theme.colors.border,
        zIndex: 10,
      },
      button: {
        width: SWAP_SIZE,
        height: SWAP_SIZE,
        borderRadius: SWAP_SIZE / 2,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      },
    }),
    [theme],
  );

  if (actions.length === 0) return null;
  const along = actions.length * SWAP_SIZE + (actions.length - 1) * SEAM_GAP + 2 * SEAM_PAD + 2;
  const across = SWAP_SIZE + 2 * SEAM_PAD + 2;
  const seam = Math.round(((isVertical ? height : width) - DIVIDER_WIDTH) * ratio + DIVIDER_WIDTH / 2);
  const posStyle = isVertical
    ? { flexDirection: "row" as const, top: seam - across / 2, left: Math.round(width / 2 - along / 2) }
    : { flexDirection: "column" as const, left: seam - across / 2, top: Math.round(height / 2 - along / 2) };

  return (
    <View style={[styles.pill, posStyle]}>
      {actions.map((action) => (
        <Pressable
          key={action.icon + action.title}
          accessibilityRole="button"
          accessibilityLabel={action.title}
          {...({ title: action.title } as object)}
          hitSlop={4}
          style={styles.button}
          onPress={action.onPress}
        >
          <Icon name={action.icon} size={12} color={theme.colors.foregroundMuted} />
        </Pressable>
      ))}
    </View>
  );
}
