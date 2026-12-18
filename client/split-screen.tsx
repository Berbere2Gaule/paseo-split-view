import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { useActionHandler, useActionScope } from "@getpaseo/plugin/client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Text, View, type LayoutChangeEvent } from "react-native";
import { DEFAULT_RATIO } from "../shared/settings";
import { clampForSize, Divider, SeamControls, type SeamAction } from "./divider";
import { useSplitTranslation } from "./i18n";
import type { PickedConversation } from "./picker";
import {
  ConversationSlot,
  PickerSlot,
  SideTabs,
  useSlotStyles,
  type LayoutToggleControl,
  type SlotActions,
} from "./slot-header";
import { freeSideText } from "./status";
import {
  clearPendingIntent,
  cycleComposerMode,
  LayoutPersistence,
  normalizeTarget,
  other,
  sameTarget,
  setRatio,
  setSlots,
  swapSlotsAndModes,
  targetKey,
  toggleOrientation,
  useComposerModes,
  useLayoutLoaded,
  usePendingIntent,
  useSplitOrientation,
  useSplitRatio,
  useSplitSlots,
  type AgentTarget,
  type Side,
  type Slots,
} from "./store";

export const SCREEN_ID = "split";
export const SCOPE = "split";

const hiddenStyle = { display: "none" } as const;

export function SplitScreen({ theme, layout, host, params, navigation }: PluginScreenProps) {
  const { t } = useSplitTranslation();
  const slots = useSplitSlots();
  const rawRatio = useSplitRatio();
  const orientation = useSplitOrientation();
  const composerModes = useComposerModes();
  const pendingIntent = usePendingIntent();
  const [picking, setPicking] = useState<Side | null>(null);
  const [maximized, setMaximized] = useState<Side | null>(null);
  const [phoneSide, setPhoneSide] = useState<Side>("left");
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Which stored side the first pane shows. Swapping flips this and reverses the flex direction,
  // so each pane keeps its conversation: Paseo rebuilds an AgentChat whose agentId changes,
  // which made both sides flash white on every swap.
  const [flipped, setFlipped] = useState(false);
  // Until the saved layout is applied, an empty split view is only "not loaded yet": showing the
  // first-conversation picker then would flash it before the saved conversations appear.
  const layoutLoaded = useLayoutLoaded();
  const [waitedForLayout, setWaitedForLayout] = useState(false);
  useEffect(() => {
    if (layoutLoaded) return;
    const timer = setTimeout(() => setWaitedForLayout(true), 800);
    return () => clearTimeout(timer);
  }, [layoutLoaded]);
  const compact = layout.compact;
  const isVertical = orientation === "vertical";
  const slotStyles = useSlotStyles(theme, compact);

  const layoutStyles = useMemo(
    () => ({
      root: { flex: 1, minWidth: 0, minHeight: 0, backgroundColor: theme.colors.surface0 },
      row: { flex: 1, flexDirection: "row" as const, minWidth: 0, minHeight: 0 },
      rowReverse: { flex: 1, flexDirection: "row-reverse" as const, minWidth: 0, minHeight: 0 },
      column: { flex: 1, flexDirection: "column" as const, minWidth: 0, minHeight: 0 },
      columnReverse: {
        flex: 1,
        flexDirection: "column-reverse" as const,
        minWidth: 0,
        minHeight: 0,
      },
      pane: { flexBasis: 0, minWidth: 0, minHeight: 0 },
      centeredPicker: {
        flex: 1,
        width: "100%" as const,
        maxWidth: 680,
        alignSelf: "center" as const,
        minWidth: 0,
        minHeight: 0,
      },
    }),
    [theme],
  );

  // A conversation sent here from elsewhere arrives in the screen's params.
  const {
    left: paramLeft,
    leftHost: paramLeftHost,
    right: paramRight,
    rightHost: paramRightHost,
    focus: paramFocus,
    pick: paramPick,
  } = params;
  useEffect(() => {
    if (paramLeft || paramRight) {
      setSlots({
        left: paramLeft ? normalizeTarget({ agentId: paramLeft, hostId: paramLeftHost }) : null,
        right: paramRight ? normalizeTarget({ agentId: paramRight, hostId: paramRightHost }) : null,
      });
    }
    if (paramFocus === "left" || paramFocus === "right") {
      setPhoneSide(paramFocus);
      setPicking(paramPick === "1" ? paramFocus : null);
      setMaximized(null);
    }
  }, [paramLeft, paramLeftHost, paramRight, paramRightHost, paramFocus, paramPick]);

  useEffect(() => {
    if (!pendingIntent) return;
    setPhoneSide(pendingIntent.focus);
    setPicking(pendingIntent.pick ? pendingIntent.focus : null);
    setMaximized(null);
    clearPendingIntent(pendingIntent.id);
  }, [pendingIntent]);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  const assign = useCallback(
    (side: Side, target: AgentTarget | null) => {
      const normalized = normalizeTarget(target);
      const next: Slots = { ...slotsRef.current };
      next[side] = normalized;
      if (normalized && sameTarget(next[other(side)], normalized, host.id)) {
        next[other(side)] = null;
      }
      setSlots(next);
      setPicking(null);
      setMaximized(null);
      setPhoneSide(side);
    },
    [host.id],
  );

  const pickTarget = useCallback(
    (side: Side, picked: PickedConversation) => {
      assign(side, { agentId: picked.agentId, hostId: picked.hostId });
    },
    [assign],
  );

  const swap = useCallback(() => {
    swapSlotsAndModes();
    setFlipped((value) => !value);
    setMaximized((side) => (side ? other(side) : null));
    setPhoneSide((side) => other(side));
  }, []);

  const handleToggleOrientation = useCallback(() => {
    setMaximized(null);
    toggleOrientation();
  }, []);

  const actions = useMemo<SlotActions>(
    () => ({
      onPick: (side) => {
        setPicking(side);
        setPhoneSide(side);
      },
      onCycleComposer: (side) => cycleComposerMode(side),
      onToggleMaximize: (side) => setMaximized((current) => (current === side ? null : side)),
      onClear: (side) => assign(side, null),
    }),
    [assign],
  );

  const layoutToggle = useMemo<LayoutToggleControl>(
    () => ({
      icon: isVertical ? (compact ? "PanelTop" : "Columns2") : "Rows2",
      title: isVertical
        ? t(compact ? "slot.switchToTabs" : "slot.switchToSideBySide")
        : t("slot.switchToStacked"),
      onPress: handleToggleOrientation,
    }),
    [isVertical, compact, t, handleToggleOrientation],
  );

  const cancelPicking = useCallback(() => setPicking(null), []);

  const resetWidth = useCallback(() => {
    setMaximized(null);
    setRatio(DEFAULT_RATIO);
  }, []);

  const scope = useActionScope(SCOPE);
  useActionHandler("swap", swap, { scope });
  useActionHandler("reset-width", resetWidth, { scope });
  useActionHandler("toggle-orientation", handleToggleOrientation, { scope });

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setSize((prev) =>
      prev.width === nextWidth && prev.height === nextHeight
        ? prev
        : { width: nextWidth, height: nextHeight },
    );
  }, []);

  const bothEmpty = slots.left === null && slots.right === null;
  // Nothing is mounted while both sides are empty: start over in the natural pane order.
  useEffect(() => {
    if (bothEmpty) setFlipped(false);
  }, [bothEmpty]);

  const marks = useMemo(() => {
    const result: Record<string, string> = {};
    if (slots.left) {
      result[targetKey(slots.left, host.id)] = t(isVertical ? "picker.markTop" : "picker.markLeft");
    }
    if (slots.right) {
      result[targetKey(slots.right, host.id)] = t(
        isVertical ? "picker.markBottom" : "picker.markRight",
      );
    }
    return result;
  }, [slots, host.id, isVertical, t]);

  const renderSide = (side: Side): ReactNode => {
    const target = slots[side];
    if (picking === side) {
      return (
        <PickerSlot
          side={side}
          orientation={orientation}
          cancellable={target !== null}
          marks={marks}
          styles={slotStyles}
          theme={theme}
          layout={layout}
          onCancel={cancelPicking}
          onPick={pickTarget}
        />
      );
    }
    if (!target) {
      if (picking !== null) {
        return (
          <View style={slotStyles.empty}>
            <Text style={slotStyles.emptyText}>
              {freeSideText(t, side, orientation)}
            </Text>
          </View>
        );
      }
      return (
        <PickerSlot
          side={side}
          orientation={orientation}
          cancellable={false}
          marks={marks}
          styles={slotStyles}
          theme={theme}
          layout={layout}
          onCancel={cancelPicking}
          onPick={pickTarget}
        />
      );
    }
    return (
      <ConversationSlot
        side={side}
        target={target}
        orientation={orientation}
        composerMode={composerModes[side]}
        compact={compact}
        maximized={maximized === side}
        styles={slotStyles}
        theme={theme}
        fallbackHostId={host.id}
        navigation={navigation}
        actions={actions}
      />
    );
  };

  if (bothEmpty && !layoutLoaded && !waitedForLayout) {
    return (
      <View style={layoutStyles.root} onLayout={onLayout}>
        <LayoutPersistence />
      </View>
    );
  }

  // Both sides empty: one clean picker (zero duplicate list, zero extra button).
  if (bothEmpty) {
    const initialSide = picking ?? "left";
    return (
      <View style={layoutStyles.root} onLayout={onLayout}>
        <LayoutPersistence />
        <View style={layoutStyles.centeredPicker}>
          <PickerSlot
            side={initialSide}
            orientation={orientation}
            subtitle={t("picker.firstSubtitle")}
            cancellable={false}
            layoutToggle={compact ? layoutToggle : null}
            marks={marks}
            styles={slotStyles}
            theme={theme}
            layout={layout}
            onCancel={cancelPicking}
            onPick={pickTarget}
          />
        </View>
      </View>
    );
  }

  // Tabs (phone, side by side) and maximize show one side only. The tree below never changes
  // shape: the other side is hidden, not unmounted, so a conversation keeps its scroll position
  // and its unsent draft when the user maximizes, restores, switches tabs, or changes layout.
  const tabs = compact && !isVertical;
  const solo: Side | null = tabs ? phoneSide : maximized && slots[maximized] ? maximized : null;
  const axisSize = isVertical ? size.height : size.width;
  const ratio = clampForSize(rawRatio, axisSize, orientation);
  // Controls for the split as a whole sit on the seam; each header only acts on its conversation.
  const seamActions: SeamAction[] = [];
  if (slots.left !== null && slots.right !== null && picking === null) {
    seamActions.push({
      icon: isVertical ? "ArrowUpDown" : "ArrowLeftRight",
      title: t(isVertical ? "slot.swapVertical" : "slot.swap"),
      onPress: swap,
    });
  }
  seamActions.push(layoutToggle);
  const showSeam = solo === null && size.width > 0 && size.height > 0;

  const renderPane = (side: Side) => {
    const grow = side === "left" ? ratio : 1 - ratio;
    const hidden = solo !== null && solo !== side;
    // A hidden side keeps a live conversation only; it never runs a picker nobody can see.
    const keep = !hidden || (slots[side] !== null && picking !== side);
    // Alone, a pane must grow to 1: flex-grow below 1 would only hand it part of the free space.
    return (
      <View
        style={[layoutStyles.pane, { flexGrow: solo === side ? 1 : grow }, hidden ? hiddenStyle : null]}
      >
        {keep ? renderSide(side) : null}
      </View>
    );
  };

  return (
    <View style={layoutStyles.root} onLayout={onLayout}>
      <LayoutPersistence />
      {tabs ? (
        <SideTabs
          active={phoneSide}
          slots={slots}
          fallbackHostId={host.id}
          theme={theme}
          styles={slotStyles}
          onSelect={setPhoneSide}
          onToggleStacked={handleToggleOrientation}
        />
      ) : null}
      <View
        style={
          isVertical
            ? flipped
              ? layoutStyles.columnReverse
              : layoutStyles.column
            : flipped
              ? layoutStyles.rowReverse
              : layoutStyles.row
        }
      >
        {renderPane(flipped ? "right" : "left")}
        {solo === null ? (
          <Divider ratio={ratio} size={axisSize} orientation={orientation} theme={theme} />
        ) : null}
        {renderPane(flipped ? "left" : "right")}
        {showSeam ? (
          <SeamControls
            ratio={ratio}
            width={size.width}
            height={size.height}
            orientation={orientation}
            theme={theme}
            actions={seamActions}
          />
        ) : null}
      </View>
    </View>
  );
}
