import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Platform, View, type ViewStyle } from "react-native";
import {
  clampRatioForSize,
  DEFAULT_RATIO,
  minPaneWidthForSize,
  type SplitOrientation,
} from "../shared/settings";
import { useSplitTranslation } from "./i18n";
import { setDividerDragging, setRatio } from "./store";
import { CONTROL_SIZE, IconButton, PRESS_SIZE, RADIUS, TOUCH } from "./ui";

type Theme = PluginScreenProps["theme"];

const isTouch = Platform.OS !== "web";

/** Shortest a stacked conversation may get while dragging the divider, in px. */
const MIN_PANE_HEIGHT = isTouch ? 150 : 180;
/**
 * Side-by-side separator takes 1 px in layout so both headers meet seamlessly at the hairline.
 * The draggable hit target overlays the seam transparently without carving a gap between panes.
 */
export const DIVIDER_WIDTH = 1;
const DIVIDER_HIT_WIDTH = TOUCH ? 16 : 10;
const SEAM_PAD = 2;
/** The seam pill, border included, fits inside the stacked divider. */
const SEAM_THICKNESS = CONTROL_SIZE + 2 * SEAM_PAD + 2;
export const STACKED_DIVIDER_HEIGHT = SEAM_THICKNESS;

export function dividerThickness(orientation: SplitOrientation = "horizontal"): number {
  return orientation === "vertical" ? STACKED_DIVIDER_HEIGHT : DIVIDER_WIDTH;
}

/** 1 px in-flow vertical hairline separating side-by-side panes with zero gutter. */
export function DividerLine({ theme }: { theme: Theme }) {
  return <View style={{ width: DIVIDER_WIDTH, backgroundColor: theme.colors.border }} />;
}

/**
 * For the web, where the browser has its own idea of a drag. It selects what the mouse passes over,
 * and takes the next drag for a move of that selection. It takes a finger for a scroll, and holds the
 * moves back.
 */
const dragOnly = { userSelect: "none", touchAction: "none" };
const colResizeCursor: ViewStyle | null =
  Platform.OS === "web"
    ? ({ cursor: "col-resize", ...dragOnly } as unknown as ViewStyle)
    : null;
const rowResizeCursor: ViewStyle | null =
  Platform.OS === "web"
    ? ({ cursor: "row-resize", ...dragOnly } as unknown as ViewStyle)
    : null;

export function clampForSize(
  ratio: number,
  size: number,
  orientation: SplitOrientation = "horizontal",
): number {
  const minPane = orientation === "vertical" ? MIN_PANE_HEIGHT : minPaneWidthForSize(size);
  return clampRatioForSize(ratio, size, minPane, dividerThickness(orientation));
}

/**
 * The separator between the two conversations (vertical in side-by-side mode, horizontal when
 * stacked). Drag it to resize (throttled to animation frames), or double-click / double-tap to
 * reset to 50/50. In side-by-side mode (`overlay`), sits transparently over the 1 px `DividerLine`
 * so the touch/pointer hit target never breaks the top header bars.
 */
export function Divider({
  ratio,
  size,
  orientation = "horizontal",
  overlay = false,
  theme,
}: {
  ratio: number;
  size: number;
  orientation?: SplitOrientation;
  overlay?: boolean;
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

  useEffect(() => {
    if (!dragging) return;
    setDividerDragging(true);
    return () => setDividerDragging(false);
  }, [dragging]);

  const styles = useMemo(
    () => ({
      dividerHorizontal: {
        width: DIVIDER_HIT_WIDTH,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: theme.colors.surface0,
      },
      dividerHorizontalOverlay: {
        position: "absolute" as const,
        top: 0,
        bottom: 0,
        width: DIVIDER_HIT_WIDTH,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: "transparent",
        zIndex: 5,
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

  const seamLeft =
    !isVertical && overlay
      ? Math.round((size - DIVIDER_WIDTH) * ratio + DIVIDER_WIDTH / 2) -
        Math.floor(DIVIDER_HIT_WIDTH / 2)
      : 0;
  const dividerStyle = isVertical
    ? styles.dividerVertical
    : overlay
      ? [styles.dividerHorizontalOverlay, { left: seamLeft }]
      : styles.dividerHorizontal;
  const lineStyle = isVertical
    ? dragging
      ? styles.lineVerticalActive
      : styles.lineVertical
    : dragging
      ? styles.lineHorizontalActive
      : overlay
        ? null
        : styles.lineHorizontal;

  return (
    <View
      {...responder.panHandlers}
      collapsable={false}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t(isVertical ? "divider.labelVertical" : "divider.label")}
      accessibilityHint={t(TOUCH ? "divider.hintTouch" : "divider.hint")}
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
      {lineStyle ? <View style={lineStyle} /> : null}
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
        justifyContent: "center" as const,
        gap: SEAM_GAP,
        padding: SEAM_PAD,
        borderRadius: RADIUS.box,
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
    }),
    [theme],
  );

  if (actions.length === 0) return null;
  const isVertical = orientation === "vertical";
  // Side by side, the buttons stack along their press height.
  const step = isVertical ? CONTROL_SIZE : PRESS_SIZE;
  const along = actions.length * step + (actions.length - 1) * SEAM_GAP + 2 * SEAM_PAD + 2;
  const across = SEAM_THICKNESS;
  const seam = isVertical
    ? Math.round((height - STACKED_DIVIDER_HEIGHT) * ratio + STACKED_DIVIDER_HEIGHT / 2)
    : Math.round((width - DIVIDER_WIDTH) * ratio + DIVIDER_WIDTH / 2);
  const posStyle = isVertical
    ? {
        flexDirection: "row" as const,
        height: across,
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
        <IconButton
          key={action.icon + action.title}
          icon={action.icon}
          title={action.title}
          theme={theme}
          disabled={action.disabled}
          onPress={action.onPress}
        />
      ))}
    </View>
  );
}
