import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Platform, Pressable, View, type ViewStyle } from "react-native";
import {
  clampRatioForSize,
  DEFAULT_RATIO,
  minPaneWidthForSize,
  type SplitOrientation,
} from "../shared/settings";
import { useSplitTranslation } from "./i18n";
import { setRatio } from "./store";

type Theme = PluginScreenProps["theme"];

const isTouch = Platform.OS !== "web";

/** Shared action button metrics so headers and divider controls stay visually consistent. */
export const ACTION_ICON_SIZE = 15;
export const ACTION_BUTTON_SIZE = isTouch ? 28 : 26;
export const ACTION_HIT_SLOP = isTouch ? 8 : 4;

/** Shortest a stacked conversation may get while dragging the divider, in px. */
const MIN_PANE_HEIGHT = isTouch ? 150 : 180;
export const DIVIDER_WIDTH = isTouch ? 16 : 10;
export const STACKED_DIVIDER_HEIGHT = isTouch ? 36 : 34;
export const SWAP_SIZE = ACTION_BUTTON_SIZE;

export function dividerThickness(orientation: SplitOrientation = "horizontal"): number {
  return orientation === "vertical" ? STACKED_DIVIDER_HEIGHT : DIVIDER_WIDTH;
}

const colResizeCursor: ViewStyle | null =
  Platform.OS === "web" ? ({ cursor: "col-resize" } as unknown as ViewStyle) : null;
const rowResizeCursor: ViewStyle | null =
  Platform.OS === "web" ? ({ cursor: "row-resize" } as unknown as ViewStyle) : null;

export function clampForSize(
  ratio: number,
  size: number,
  orientation: SplitOrientation = "horizontal",
): number {
  const minPane = orientation === "vertical" ? MIN_PANE_HEIGHT : minPaneWidthForSize(size);
  return clampRatioForSize(ratio, size, minPane, dividerThickness(orientation));
}

export function clampForWidth(ratio: number, width: number): number {
  return clampForSize(ratio, width, "horizontal");
}

/**
 * The separator between the two conversations (vertical in side-by-side mode, horizontal when
 * stacked). Drag it to resize (throttled to animation frames), or double-click / double-tap to
 * reset to 50/50.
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
  const rafRef = useRef<number | null>(null);
  const pendingRatioRef = useRef<{ value: number; axis: SplitOrientation } | null>(null);
  const isVertical = orientation === "vertical";

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      pendingRatioRef.current = null;
    };
  }, []);

  const styles = useMemo(
    () => ({
      dividerHorizontal: {
        width: DIVIDER_WIDTH,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: theme.colors.surface0,
      },
      dividerVertical: {
        height: STACKED_DIVIDER_HEIGHT,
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
    }),
    [theme],
  );

  const responder = useMemo(() => {
    const flushPending = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const pending = pendingRatioRef.current;
      if (pending) {
        pendingRatioRef.current = null;
        setRatio(pending.value, pending.axis);
      }
    };

    const scheduleRatio = (value: number, axis: SplitOrientation) => {
      pendingRatioRef.current = { value, axis };
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const pending = pendingRatioRef.current;
        if (pending) {
          pendingRatioRef.current = null;
          setRatio(pending.value, pending.axis);
        }
      });
    };

    return PanResponder.create({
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
        const usable = Math.max(0, total - dividerThickness(axis));
        const delta = axis === "vertical" ? gesture.dy : gesture.dx;
        if (usable > 0) {
          scheduleRatio(clampForSize(start.current + delta / usable, total, axis), axis);
        }
      },
      onPanResponderRelease: (_event, gesture) => {
        flushPending();
        setDragging(false);
        if (Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3) return;
        const now = Date.now();
        if (now - lastTap.current < 350) {
          setRatio(DEFAULT_RATIO, orientationRef.current);
          lastTap.current = 0;
        } else {
          lastTap.current = now;
        }
      },
      onPanResponderTerminate: () => {
        flushPending();
        setDragging(false);
      },
    });
  }, []);

  const step = (delta: number) =>
    setRatio(
      clampForSize(ratioRef.current + delta, sizeRef.current, orientationRef.current),
      orientationRef.current,
    );

  const dividerStyle = isVertical ? styles.dividerVertical : styles.dividerHorizontal;
  const lineStyle = isVertical
    ? dragging
      ? styles.lineVerticalActive
      : styles.lineVertical
    : dragging
      ? styles.lineHorizontalActive
      : styles.lineHorizontal;

  return (
    <View
      {...responder.panHandlers}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t(isVertical ? "divider.labelVertical" : "divider.label")}
      accessibilityHint={t(isTouch ? "divider.hintTouch" : "divider.hint")}
      accessibilityValue={{
        text: t(isVertical ? "divider.valueVertical" : "divider.value", {
          percent: Math.round(ratio * 100),
        }),
      }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }, { name: "activate" }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === "increment") step(0.05);
        else if (event.nativeEvent.actionName === "decrement") step(-0.05);
        else setRatio(DEFAULT_RATIO, orientationRef.current);
      }}
      style={[dividerStyle, isVertical ? rowResizeCursor : colResizeCursor]}
    >
      <View style={lineStyle} />
    </View>
  );
}

export interface SeamAction {
  readonly icon: string;
  readonly title: string;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}

const SEAM_GAP = 2;
const SEAM_PAD = 2;

/**
 * Controls for the split as a whole (swap the two sides, switch layout), rendered as a unified
 * compact pill centered on the divider in both side-by-side (vertical pill) and stacked
 * (horizontal pill) orientations.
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
  const styles = useMemo(
    () => ({
      pill: {
        position: "absolute" as const,
        alignItems: "center" as const,
        gap: SEAM_GAP,
        padding: SEAM_PAD,
        borderRadius: SWAP_SIZE / 2 + SEAM_PAD,
        backgroundColor: theme.colors.surface0,
        borderWidth: 1,
        borderColor: theme.colors.border,
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 1 },
        elevation: 2,
        zIndex: 10,
      },
      button: {
        width: SWAP_SIZE,
        height: SWAP_SIZE,
        borderRadius: SWAP_SIZE / 2,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      },
      buttonDisabled: {
        opacity: 0.35,
      },
    }),
    [theme],
  );

  if (actions.length === 0) return null;
  const along = actions.length * SWAP_SIZE + (actions.length - 1) * SEAM_GAP + 2 * SEAM_PAD + 2;
  const across = SWAP_SIZE + 2 * SEAM_PAD + 2;
  const isVertical = orientation === "vertical";
  const seam = isVertical
    ? Math.round((height - STACKED_DIVIDER_HEIGHT) * ratio + STACKED_DIVIDER_HEIGHT / 2)
    : Math.round((width - DIVIDER_WIDTH) * ratio + DIVIDER_WIDTH / 2);
  const posStyle = isVertical
    ? {
        flexDirection: "row" as const,
        top: seam - across / 2,
        left: Math.round(width / 2 - along / 2),
      }
    : {
        flexDirection: "column" as const,
        left: seam - across / 2,
        top: Math.round(height / 2 - along / 2),
      };

  return (
    <View style={[styles.pill, posStyle]}>
      {actions.map((action) => (
        <Pressable
          key={action.icon + action.title}
          accessibilityRole="button"
          accessibilityLabel={action.title}
          accessibilityState={{ disabled: Boolean(action.disabled) }}
          {...({ title: action.title } as object)}
          disabled={action.disabled}
          hitSlop={ACTION_HIT_SLOP}
          style={[styles.button, action.disabled ? styles.buttonDisabled : null]}
          onPress={action.onPress}
        >
          <Icon
            name={action.icon}
            size={ACTION_ICON_SIZE}
            color={theme.colors.foregroundMuted}
          />
        </Pressable>
      ))}
    </View>
  );
}
