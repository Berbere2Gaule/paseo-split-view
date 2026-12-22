import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { useActionHandler, useActionScope, useAgent } from "@getpaseo/plugin/client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Text, View, type LayoutChangeEvent } from "react-native";
import { DEFAULT_RATIO } from "../shared/settings";
import { clampForSize, Divider, SeamControls, type SeamAction } from "./divider";
import { ForwardAnswerModal, type ForwardRequest } from "./forward-modal";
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
import { freeSideText, useAgentRefPair } from "./status";
import {
  assignSlot,
  clearPendingIntent,
  commitCompare,
  cycleComposerMode,
  LayoutPersistence,
  normalizeTarget,
  openPair,
  other,
  sameTarget,
  setCompactViewport,
  setOrientation,
  setRatio,
  setSlots,
  startCompareSession,
  swapSlotsAndModes,
  targetHostId,
  targetKey,
  toggleOrientation,
  useComposerModes,
  useLayoutLoaded,
  usePendingIntent,
  useRecentPairs,
  useSplitOrientation,
  useSplitRatios,
  useSplitSlots,
  type AgentTarget,
  type CompareSession,
  type RecentPair,
  type Side,
  type Slots,
} from "./store";

export const SCREEN_ID = "split";
export const SCOPE = "split";

const hiddenStyle = { display: "none" } as const;
const selectWorkspaceKey = (agent: PluginAgentSnapshot) => agent.workspace.key;
const selectCompareTitle = (agent: PluginAgentSnapshot) => agent.title?.trim() || null;

export function SplitScreen({ theme, layout, host, params, navigation }: PluginScreenProps) {
  const { t } = useSplitTranslation();
  const slots = useSplitSlots();
  const ratios = useSplitRatios();
  const orientation = useSplitOrientation();
  const rawRatio = ratios[orientation];
  const composerModes = useComposerModes();
  const recentPairs = useRecentPairs();
  const pendingIntent = usePendingIntent();
  const [picking, setPicking] = useState<Side | null>(null);
  const [compareSession, setCompareSession] = useState<CompareSession | null>(null);
  const [maximized, setMaximized] = useState<Side | null>(null);
  const [phoneSide, setPhoneSide] = useState<Side>("left");
  const [forwardFrom, setForwardFrom] = useState<Side | null>(null);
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
  useEffect(() => {
    setCompactViewport(compact);
  }, [compact]);

  // Guard against desktop-vertical-maximize → compact resize trap: restore automatically in compact mode.
  useEffect(() => {
    if (compact && maximized !== null) setMaximized(null);
  }, [compact, maximized]);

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

  // Consume legacy route params at most once per param signature so remounting a restored route
  // never overwrites newer user selections in the store.
  const {
    left: paramLeft,
    leftHost: paramLeftHost,
    right: paramRight,
    rightHost: paramRightHost,
    focus: paramFocus,
    pick: paramPick,
  } = params;
  const consumedParamsKey = useRef<string | null>(null);
  useEffect(() => {
    const sig = [
      paramLeft ?? "",
      paramLeftHost ?? "",
      paramRight ?? "",
      paramRightHost ?? "",
      paramFocus ?? "",
      paramPick ?? "",
    ].join("|");
    if (sig === "|||||" || consumedParamsKey.current === sig) return;
    consumedParamsKey.current = sig;
    if (paramLeft || paramRight) {
      setSlots(
        {
          left: paramLeft ? normalizeTarget({ agentId: paramLeft, hostId: paramLeftHost }) : null,
          right: paramRight
            ? normalizeTarget({ agentId: paramRight, hostId: paramRightHost })
            : null,
        },
        host.id,
      );
    }
    if (paramFocus === "left" || paramFocus === "right") {
      setPhoneSide(paramFocus);
      setPicking(paramPick === "1" ? paramFocus : null);
      setCompareSession(null);
      setMaximized(null);
    }
  }, [paramLeft, paramLeftHost, paramRight, paramRightHost, paramFocus, paramPick, host.id]);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  // First-ever launch on a portrait tablet/window: start stacked so both conversations have full width.
  const portraitInitRef = useRef(false);
  useEffect(() => {
    if (portraitInitRef.current || !layoutLoaded || size.width <= 0 || size.height <= 0) return;
    portraitInitRef.current = true;
    if (
      slots.left === null &&
      slots.right === null &&
      recentPairs.length === 0 &&
      !compact &&
      size.height > size.width &&
      orientation === "horizontal"
    ) {
      setOrientation("vertical");
    }
  }, [layoutLoaded, size.width, size.height, slots.left, slots.right, recentPairs.length, compact, orientation]);

  // On phones, if only the right slot is populated (e.g. after hydration), show it instead of an empty left tab.
  const autoFocusedRightRef = useRef(false);
  useEffect(() => {
    if (!layoutLoaded || autoFocusedRightRef.current) return;
    autoFocusedRightRef.current = true;
    if (slots.left === null && slots.right !== null && picking === null && compareSession === null) {
      setPhoneSide("right");
    }
  }, [layoutLoaded, slots.left, slots.right, picking, compareSession]);

  useEffect(() => {
    if (!pendingIntent) return;
    if (pendingIntent.kind === "compare") {
      const session = startCompareSession(slotsRef.current, pendingIntent.anchor, host.id);
      if (session) {
        setCompareSession(session);
        setPicking(session.pickSide);
        setPhoneSide(session.pickSide);
        setMaximized(null);
      }
    } else {
      setCompareSession(null);
      setPhoneSide(pendingIntent.focus);
      setPicking(pendingIntent.pick ? pendingIntent.focus : null);
      setMaximized(null);
    }
    clearPendingIntent(pendingIntent.id);
  }, [pendingIntent, host.id]);

  // Displayed slots: during a non-destructive "Compare with…" session, preview the anchor without
  // mutating the persisted store until the user picks a second conversation.
  const displayedSlots = useMemo<Slots>(() => {
    if (!compareSession) return slots;
    return {
      left: compareSession.anchorSide === "left" ? compareSession.anchor : slots.left,
      right: compareSession.anchorSide === "right" ? compareSession.anchor : slots.right,
    };
  }, [compareSession, slots]);

  // Single batched `useAgents` lookup for both slots, shared by headers, tabs, and workspace comparison.
  const [leftRef, rightRef] = useAgentRefPair(
    displayedSlots.left ? targetHostId(displayedSlots.left, host.id) : null,
    displayedSlots.left?.agentId ?? null,
    displayedSlots.right ? targetHostId(displayedSlots.right, host.id) : null,
    displayedSlots.right?.agentId ?? null,
  );
  const leftWorkspaceKey = useAgent(leftRef ?? "", selectWorkspaceKey);
  const rightWorkspaceKey = useAgent(rightRef ?? "", selectWorkspaceKey);
  const sameWorkspace = Boolean(
    leftWorkspaceKey && rightWorkspaceKey && leftWorkspaceKey === rightWorkspaceKey,
  );

  const compareAnchorRef = compareSession
    ? compareSession.anchorSide === "left"
      ? leftRef
      : rightRef
    : null;
  const compareAnchorTitle = useAgent(compareAnchorRef ?? "", selectCompareTitle);

  const assign = useCallback(
    (side: Side, target: AgentTarget | null) => {
      setCompareSession(null);
      assignSlot(side, target, host.id);
      setPicking(null);
      setMaximized(null);
      setPhoneSide(side);
    },
    [host.id],
  );

  const handleOpenPair = useCallback(
    (pair: RecentPair) => {
      setCompareSession(null);
      openPair(pair, host.id);
      setPicking(null);
      setMaximized(null);
      setPhoneSide("left");
    },
    [host.id],
  );

  const compareSessionRef = useRef(compareSession);
  compareSessionRef.current = compareSession;

  const pickTarget = useCallback(
    (side: Side, picked: PickedConversation) => {
      const target: AgentTarget = { agentId: picked.agentId, hostId: picked.hostId };
      const activeCompare = compareSessionRef.current;
      if (activeCompare && side === activeCompare.pickSide) {
        if (sameTarget(activeCompare.anchor, target, host.id)) {
          setCompareSession(null);
          setPicking(null);
          return;
        }
        commitCompare(activeCompare, target, host.id);
        setCompareSession(null);
        setPicking(null);
        setMaximized(null);
        setPhoneSide(side);
        return;
      }
      assign(side, target);
    },
    [assign, host.id],
  );

  const pickingRef = useRef(picking);
  pickingRef.current = picking;

  const swap = useCallback(() => {
    // Allow swapping whenever at least one conversation is open and no picker/compare is active.
    if (
      pickingRef.current !== null ||
      compareSessionRef.current !== null ||
      (slotsRef.current.left === null && slotsRef.current.right === null)
    ) {
      return;
    }
    swapSlotsAndModes();
    setFlipped((value) => !value);
    setMaximized((side) => (side ? other(side) : null));
    setPhoneSide((side) => other(side));
  }, []);

  const handleToggleOrientation = useCallback(() => {
    setMaximized(null);
    toggleOrientation();
  }, []);

  const handleOpenLinked = useCallback(
    (fromSide: Side, target: AgentTarget) => {
      const destSide = other(fromSide);
      const activeCompare = compareSessionRef.current;
      if (activeCompare) {
        if (sameTarget(activeCompare.anchor, target, host.id)) {
          setCompareSession(null);
          setPicking(null);
          return;
        }
        commitCompare(activeCompare, target, host.id);
        setCompareSession(null);
        setPicking(null);
        setMaximized(null);
        setPhoneSide(activeCompare.pickSide);
        return;
      }
      if (!sameTarget(slotsRef.current[destSide], target, host.id)) {
        assignSlot(destSide, target, host.id);
      }
      setPicking(null);
      setMaximized(null);
      setPhoneSide(destSide);
    },
    [host.id],
  );

  const actions = useMemo<SlotActions>(
    () => ({
      onPick: (side) => {
        setCompareSession(null);
        setPicking(side);
        setPhoneSide(side);
      },
      onCycleComposer: (side) => cycleComposerMode(side),
      onToggleMaximize: (side) => setMaximized((current) => (current === side ? null : side)),
      onForward: (side) => setForwardFrom(side),
      onOpenLinked: handleOpenLinked,
      onSwap: swap,
      onClear: (side) => {
        if (compareSessionRef.current && compareSessionRef.current.anchorSide === side) {
          setCompareSession(null);
          setPicking(null);
          return;
        }
        assign(side, null);
      },
    }),
    [assign, handleOpenLinked, swap],
  );

  const closeForward = useCallback(() => setForwardFrom(null), []);

  const forwardRequest = useMemo<ForwardRequest | null>(() => {
    if (!forwardFrom || picking !== null || compareSession !== null) return null;
    const toSide = other(forwardFrom);
    const source = displayedSlots[forwardFrom];
    const target = displayedSlots[toSide];
    if (!source || !target) return null;
    return { fromSide: forwardFrom, toSide, orientation, sameWorkspace, source, target };
  }, [forwardFrom, picking, compareSession, displayedSlots, orientation, sameWorkspace]);

  const layoutToggle = useMemo<LayoutToggleControl>(
    () => ({
      icon: isVertical ? "Columns2" : "Rows2",
      title: isVertical
        ? t(compact ? "slot.switchToTabs" : "slot.switchToSideBySide")
        : t("slot.switchToStacked"),
      onPress: handleToggleOrientation,
    }),
    [isVertical, compact, t, handleToggleOrientation],
  );

  const cancelPicking = useCallback(() => {
    setCompareSession(null);
    setPicking(null);
  }, []);

  const resetWidth = useCallback(() => {
    setMaximized(null);
    setRatio(DEFAULT_RATIO);
  }, []);

  const toggleMaximizeAction = useCallback(() => {
    if (compact) return;
    setMaximized((current) => {
      if (current) return null;
      if (slotsRef.current[phoneSide]) return phoneSide;
      if (slotsRef.current.left) return "left";
      if (slotsRef.current.right) return "right";
      return null;
    });
  }, [compact, phoneSide]);

  const toggleReadOnlyLeft = useCallback(() => {
    if (slotsRef.current.left) cycleComposerMode("left");
  }, []);

  const toggleReadOnlyRight = useCallback(() => {
    if (slotsRef.current.right) cycleComposerMode("right");
  }, []);

  const togglePickLeft = useCallback(() => {
    setCompareSession(null);
    setPhoneSide("left");
    setPicking((current) => (current === "left" ? null : "left"));
  }, []);

  const togglePickRight = useCallback(() => {
    setCompareSession(null);
    setPhoneSide("right");
    setPicking((current) => (current === "right" ? null : "right"));
  }, []);

  const scope = useActionScope(SCOPE);
  useActionHandler("swap", swap, { scope });
  useActionHandler("reset-width", resetWidth, { scope });
  useActionHandler("toggle-orientation", handleToggleOrientation, { scope });
  useActionHandler("toggle-maximize", toggleMaximizeAction, { scope });
  useActionHandler("toggle-readonly-left", toggleReadOnlyLeft, { scope });
  useActionHandler("toggle-readonly-right", toggleReadOnlyRight, { scope });
  useActionHandler("pick-left", togglePickLeft, { scope });
  useActionHandler("pick-right", togglePickRight, { scope });

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setSize((prev) =>
      prev.width === nextWidth && prev.height === nextHeight
        ? prev
        : { width: nextWidth, height: nextHeight },
    );
  }, []);

  const bothEmpty = displayedSlots.left === null && displayedSlots.right === null;
  // Nothing is mounted while both sides are empty: start over in the natural pane order.
  useEffect(() => {
    if (bothEmpty) setFlipped(false);
  }, [bothEmpty]);

  const marks = useMemo(() => {
    const result: Record<string, string> = {};
    if (displayedSlots.left) {
      result[targetKey(displayedSlots.left, host.id)] = t(
        isVertical ? "picker.markTop" : "picker.markLeft",
      );
    }
    if (displayedSlots.right) {
      result[targetKey(displayedSlots.right, host.id)] = t(
        isVertical ? "picker.markBottom" : "picker.markRight",
      );
    }
    return result;
  }, [displayedSlots, host.id, isVertical, t]);

  const compareSubtitle =
    compareSession && compareAnchorTitle
      ? t("picker.compareSubtitle", { title: compareAnchorTitle })
      : undefined;

  const canSwap =
    (displayedSlots.left !== null || displayedSlots.right !== null) &&
    picking === null &&
    compareSession === null;
  const tabs = compact && !isVertical;

  const renderSide = (side: Side, hidden: boolean): ReactNode => {
    const target = displayedSlots[side];
    const oppositeTarget = displayedSlots[other(side)];
    const refForSide = side === "left" ? leftRef : rightRef;
    const isComparePickSide = compareSession?.pickSide === side;

    if (picking === side || isComparePickSide) {
      return (
        <PickerSlot
          side={side}
          orientation={orientation}
          subtitle={isComparePickSide ? compareSubtitle : undefined}
          cancellable={isComparePickSide || target !== null}
          marks={marks}
          otherTarget={oppositeTarget}
          fallbackHostId={host.id}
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
          otherTarget={oppositeTarget}
          fallbackHostId={host.id}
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
        agentRef={refForSide}
        otherTarget={oppositeTarget}
        orientation={orientation}
        composerMode={composerModes[side]}
        hidden={hidden}
        preferAgentTitle={sameWorkspace}
        canForward={picking === null && compareSession === null && oppositeTarget !== null}
        canSwap={canSwap}
        showSwapInMenu={tabs}
        compact={compact}
        maximized={!compact && maximized === side}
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
            fallbackHostId={host.id}
            recentPairs={recentPairs}
            onOpenPair={handleOpenPair}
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
  // shape: the other side is hidden, not unmounted, and temporarily hides its composer so Paseo
  // does not clear attention alerts on hidden conversations while preserving drafts in useDraftStore.
  const effectiveMaximized = compact ? null : maximized;
  const solo: Side | null = tabs
    ? phoneSide
    : effectiveMaximized && displayedSlots[effectiveMaximized]
      ? effectiveMaximized
      : null;
  const axisSize = isVertical ? size.height : size.width;
  const ratio = clampForSize(rawRatio, axisSize, orientation);
  // Controls for the split as a whole sit as a unified pill centered on the divider in both orientations.
  const seamActions: SeamAction[] = [];
  if (canSwap) {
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
    const keep =
      !hidden ||
      (displayedSlots[side] !== null && picking !== side && compareSession?.pickSide !== side);
    // Alone, a pane must grow to 1: flex-grow below 1 would only hand it part of the free space.
    return (
      <View
        style={[layoutStyles.pane, { flexGrow: solo === side ? 1 : grow }, hidden ? hiddenStyle : null]}
      >
        {keep ? renderSide(side, hidden) : null}
      </View>
    );
  };

  return (
    <View style={layoutStyles.root} onLayout={onLayout}>
      <LayoutPersistence />
      {tabs ? (
        <SideTabs
          active={phoneSide}
          slots={displayedSlots}
          leftRef={leftRef}
          rightRef={rightRef}
          preferAgentTitle={sameWorkspace}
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
      <ForwardAnswerModal
        request={forwardRequest}
        currentHostId={host.id}
        theme={theme}
        t={t}
        onClose={closeForward}
      />
    </View>
  );
}
