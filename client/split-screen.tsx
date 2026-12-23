import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { useActionHandler, useActionScope, useAgent } from "@getpaseo/plugin/client";
import { Icon, useToast } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import { DEFAULT_RATIO } from "../shared/settings";
import { BroadcastModal, type BroadcastRequest } from "./broadcast-modal";
import { clampForSize, Divider, SeamControls, type SeamAction } from "./divider";
import { ForwardAnswerModal, type ForwardRequest } from "./forward-modal";
import { useSplitTranslation } from "./i18n";
import { NewSessionBanner } from "./new-session-banner";
import type { PickedConversation } from "./picker";
import { PairsModal } from "./recent-pairs";
import { SecondOpinionModal, type SecondOpinionRequest } from "./second-opinion-modal";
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
  beginNativeSession,
  cancelPickerState,
  clearSplitUiOverlays,
  commitCompare,
  cycleComposerMode,
  dismissNativeSession,
  dismissUndo,
  focusSide,
  getSlots,
  getSplitUi,
  isPairPinned,
  LayoutPersistence,
  normalizeTarget,
  openPair,
  openPickerForSide,
  other,
  registerSplitScreenMount,
  sameTarget,
  setActiveSideState,
  setCompactViewport,
  setCurrentHostId,
  setMaximizedState,
  setOrientation,
  setRatio,
  setSlots,
  sideFacing,
  swapSlotsAndModes,
  swapSplitUi,
  targetHostId,
  targetKey,
  toggleMaximizedState,
  toggleOrientation,
  togglePickerForSide,
  togglePinPair,
  undoLastChange,
  useComposerModes,
  useLayoutLoaded,
  usePendingNativeSession,
  usePinnedPairs,
  useRecentPairs,
  useSplitOrientation,
  useSplitRatios,
  useSplitSlots,
  useSplitUi,
  useUndoSnapshot,
  type AgentTarget,
  type PendingNativeSession,
  type RecentPair,
  type Side,
  type Slots,
} from "./store";

export const SCREEN_ID = "split";
export const SCOPE = "split";

const hiddenStyle = { display: "none" } as const;
const hasUseToast = typeof useToast === "function";
const UNDO_TIMEOUT_MS = 6000;
const selectWorkspaceKey = (agent: PluginAgentSnapshot) => agent.workspace.key;
const selectCompareTitle = (agent: PluginAgentSnapshot) => agent.title?.trim() || null;

interface FocusableContainer {
  querySelector?: (selector: string) => { focus?: () => void } | null;
}

function focusComposerInside(node: View | null) {
  if (Platform.OS !== "web" || !node) return;
  try {
    const container = node as unknown as FocusableContainer;
    const input = container.querySelector?.('textarea, input, [contenteditable="true"]');
    input?.focus?.();
  } catch {
    // Best-effort desktop focus enhancement only.
  }
}

export function SplitScreen({ theme, layout, host, params, navigation }: PluginScreenProps) {
  const { t } = useSplitTranslation();
  const toast = hasUseToast ? useToast() : null;
  const slots = useSplitSlots();
  const ratios = useSplitRatios();
  const orientation = useSplitOrientation();
  const rawRatio = ratios[orientation];
  const composerModes = useComposerModes();
  const recentPairs = useRecentPairs();
  const pinnedPairs = usePinnedPairs();
  const undoSnapshot = useUndoSnapshot();
  const pendingNative = usePendingNativeSession();
  const { picking, compareSession, activeSide, maximized } = useSplitUi();
  const [forwardFrom, setForwardFrom] = useState<Side | null>(null);
  const [opinionRequest, setOpinionRequest] = useState<SecondOpinionRequest | null>(null);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [pairsModalOpen, setPairsModalOpen] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const leftPaneRef = useRef<View | null>(null);
  const rightPaneRef = useRef<View | null>(null);
  // Which stored side the first pane shows. Swapping flips this and reverses the flex direction,
  // so each pane keeps its conversation: Paseo rebuilds an AgentChat whose agentId changes,
  // which made both sides flash white on every swap.
  const [flipped, setFlipped] = useState(false);
  // Until the saved layout is applied, an empty split view is only "not loaded yet": showing the
  // first-conversation picker then would flash it before the saved conversations appear.
  const layoutLoaded = useLayoutLoaded();
  const [waitedForLayout, setWaitedForLayout] = useState(false);
  useEffect(() => {
    setCurrentHostId(host.id);
    return registerSplitScreenMount();
  }, [host.id]);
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
    if (compact && maximized !== null) setMaximizedState(null);
  }, [compact, maximized]);

  // Auto-dismiss transient undo banner after a short grace window.
  useEffect(() => {
    if (!undoSnapshot) return;
    const timer = setTimeout(() => dismissUndo(), UNDO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [undoSnapshot]);

  const isVertical = orientation === "vertical";
  const slotStyles = useSlotStyles(theme, compact);

  const layoutStyles = useMemo(
    () => ({
      root: { flex: 1, minWidth: 0, minHeight: 0, backgroundColor: theme.colors.surface0 },
      body: { flex: 1, minWidth: 0, minHeight: 0 },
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
      undoOverlayBottom: {
        position: "absolute" as const,
        left: 16,
        right: 16,
        bottom: 16,
        alignItems: "center" as const,
        zIndex: 25,
      },
      undoOverlayBottomLeft: {
        position: "absolute" as const,
        left: 16,
        right: 16,
        bottom: 16,
        alignItems: "flex-start" as const,
        zIndex: 25,
      },
      undoOverlayBottomRight: {
        position: "absolute" as const,
        left: 16,
        right: 16,
        bottom: 16,
        alignItems: "flex-end" as const,
        zIndex: 25,
      },
      undoOverlayTop: {
        position: "absolute" as const,
        left: 12,
        right: 12,
        top: 52,
        alignItems: "center" as const,
        zIndex: 25,
      },
      undoOverlayTabs: {
        position: "absolute" as const,
        left: 12,
        right: 12,
        top: 96,
        alignItems: "center" as const,
        zIndex: 25,
      },
      undoPill: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 10,
        paddingLeft: 12,
        paddingRight: 8,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface2,
        shadowColor: "#000",
        shadowOpacity: 0.16,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
      },
      undoLabel: {
        color: theme.colors.foreground,
        fontSize: theme.fontSize?.sm ?? 13,
      },
      undoAction: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: theme.colors.accent,
      },
      undoActionText: {
        color: theme.colors.accentForeground,
        fontSize: theme.fontSize?.sm ?? 12,
      },
      undoDismiss: {
        padding: 4,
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
      focusSide(paramFocus, paramPick === "1");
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
      setActiveSideState("right");
    }
  }, [layoutLoaded, slots.left, slots.right, picking, compareSession]);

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
      assignSlot(side, target, host.id);
      focusSide(side, false);
    },
    [host.id],
  );

  const handleOpenPair = useCallback(
    (pair: RecentPair) => {
      openPair(pair, host.id);
      focusSide("left", false);
    },
    [host.id],
  );

  const handleTogglePinPair = useCallback(
    (pair: RecentPair) => {
      const pinned = togglePinPair(pair.left, pair.right, host.id);
      toast?.show(t(pinned ? "slot.pairPinnedToast" : "slot.pairUnpinnedToast"), {
        variant: "success",
      });
    },
    [host.id, toast, t],
  );

  const handleTogglePinCurrentPair = useCallback(() => {
    const left = slotsRef.current.left;
    const right = slotsRef.current.right;
    if (!left || !right) return;
    const pinned = togglePinPair(left, right, host.id);
    toast?.show(t(pinned ? "slot.pairPinnedToast" : "slot.pairUnpinnedToast"), {
      variant: "success",
    });
  }, [host.id, toast, t]);

  const handleUndo = useCallback(() => {
    if (!undoLastChange(host.id)) return;
    clearSplitUiOverlays();
  }, [host.id]);

  const pickTarget = useCallback(
    (side: Side, picked: PickedConversation) => {
      const target: AgentTarget = { agentId: picked.agentId, hostId: picked.hostId };
      const activeCompare = getSplitUi().compareSession;
      if (activeCompare && side === activeCompare.pickSide) {
        if (sameTarget(activeCompare.anchor, target, host.id)) {
          cancelPickerState();
          return;
        }
        commitCompare(activeCompare, target, host.id);
        focusSide(side, false);
        return;
      }
      assign(side, target);
    },
    [assign, host.id],
  );

  const handleOpenNative = useCallback((side: Side, knownAgentKeys: ReadonlySet<string>) => {
    beginNativeSession(side, getSplitUi().compareSession, knownAgentKeys);
  }, []);

  const handleOpenNewSession = useCallback(
    (pending: PendingNativeSession, target: AgentTarget) => {
      const { compare } = pending;
      if (!compare || !commitCompare(compare, target, host.id)) {
        assign(pending.side, target);
        return;
      }
      focusSide(pending.side, false);
    },
    [assign, host.id],
  );

  const closeSecondOpinion = useCallback(() => setOpinionRequest(null), []);
  const handleOpinionCreated = useCallback(
    (request: SecondOpinionRequest, created: AgentTarget) => {
      // Read the store, not a render: the pair can be swapped or left while the agent is created.
      assign(sideFacing(getSlots(), request.source, request.toSide, host.id), created);
    },
    [assign, host.id],
  );

  const swap = useCallback(() => {
    const ui = getSplitUi();
    // Allow swapping whenever at least one conversation is open and no picker/compare is active.
    if (
      ui.picking !== null ||
      ui.compareSession !== null ||
      (slotsRef.current.left === null && slotsRef.current.right === null)
    ) {
      return;
    }
    swapSlotsAndModes();
    setFlipped((value) => !value);
    swapSplitUi();
  }, []);

  const handleToggleOrientation = useCallback(() => {
    setMaximizedState(null);
    toggleOrientation();
  }, []);

  const handleOpenLinked = useCallback(
    (fromSide: Side, target: AgentTarget) => {
      const destSide = other(fromSide);
      const activeCompare = getSplitUi().compareSession;
      if (activeCompare) {
        if (sameTarget(activeCompare.anchor, target, host.id)) {
          cancelPickerState();
          return;
        }
        commitCompare(activeCompare, target, host.id);
        focusSide(activeCompare.pickSide, false);
        return;
      }
      if (!sameTarget(slotsRef.current[destSide], target, host.id)) {
        assignSlot(destSide, target, host.id);
      }
      focusSide(destSide, false);
    },
    [host.id],
  );

  const openBroadcast = useCallback(() => {
    const ui = getSplitUi();
    if (
      ui.picking !== null ||
      ui.compareSession !== null ||
      !slotsRef.current.left ||
      !slotsRef.current.right
    ) {
      return;
    }
    setBroadcastOpen(true);
  }, []);

  const closeBroadcast = useCallback(() => setBroadcastOpen(false), []);
  const openPairsModal = useCallback(() => setPairsModalOpen(true), []);

  const focusOtherPane = useCallback(() => {
    const ui = getSplitUi();
    const next = other(ui.activeSide);
    setActiveSideState(next);
    if (ui.maximized) setMaximizedState(next);
    const paneNode = next === "left" ? leftPaneRef.current : rightPaneRef.current;
    requestAnimationFrame(() => focusComposerInside(paneNode));
  }, []);

  const actions = useMemo<SlotActions>(
    () => ({
      onPick: (side) => openPickerForSide(side),
      onCycleComposer: (side) => cycleComposerMode(side),
      onToggleMaximize: (side) => toggleMaximizedState(side),
      onForward: (side) => setForwardFrom(side),
      onSecondOpinion: (side) => {
        const source = slotsRef.current[side];
        if (source) setOpinionRequest({ source, toSide: other(side) });
      },
      onBroadcast: openBroadcast,
      onTogglePinPair: handleTogglePinCurrentPair,
      onOpenPairs: openPairsModal,
      onOpenLinked: handleOpenLinked,
      onSwap: swap,
      onClear: (side) => {
        const activeCompare = getSplitUi().compareSession;
        if (activeCompare && activeCompare.anchorSide === side) {
          cancelPickerState();
          return;
        }
        assign(side, null);
      },
    }),
    [assign, handleOpenLinked, handleTogglePinCurrentPair, openBroadcast, openPairsModal, swap],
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

  const broadcastRequest = useMemo<BroadcastRequest | null>(() => {
    if (!broadcastOpen || picking !== null || compareSession !== null) return null;
    if (!displayedSlots.left || !displayedSlots.right) return null;
    return {
      left: displayedSlots.left,
      right: displayedSlots.right,
      orientation,
      sameWorkspace,
    };
  }, [broadcastOpen, picking, compareSession, displayedSlots, orientation, sameWorkspace]);

  const currentPairPinned = useMemo(
    () => isPairPinned(pinnedPairs, displayedSlots.left, displayedSlots.right, host.id),
    [pinnedPairs, displayedSlots.left, displayedSlots.right, host.id],
  );
  const hasPinnedPairs = pinnedPairs.length > 0;
  const hasSavedPairs = hasPinnedPairs || recentPairs.length > 0;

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
    cancelPickerState();
  }, []);

  const resetWidth = useCallback(() => {
    setMaximizedState(null);
    setRatio(DEFAULT_RATIO);
  }, []);

  const toggleMaximizeAction = useCallback(() => {
    if (compact) return;
    const ui = getSplitUi();
    if (ui.maximized) {
      setMaximizedState(null);
      return;
    }
    if (slotsRef.current[ui.activeSide]) setMaximizedState(ui.activeSide);
    else if (slotsRef.current.left) setMaximizedState("left");
    else if (slotsRef.current.right) setMaximizedState("right");
  }, [compact]);

  const toggleReadOnlyLeft = useCallback(() => {
    if (slotsRef.current.left) cycleComposerMode("left");
  }, []);

  const toggleReadOnlyRight = useCallback(() => {
    if (slotsRef.current.right) cycleComposerMode("right");
  }, []);

  const togglePickLeft = useCallback(() => {
    togglePickerForSide("left");
  }, []);

  const togglePickRight = useCallback(() => {
    togglePickerForSide("right");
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
  useActionHandler("focus-other", focusOtherPane, { scope });
  useActionHandler("broadcast", openBroadcast, { scope });
  useActionHandler("undo", handleUndo, { scope });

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

  const leftShowsPicker =
    picking === "left" || compareSession?.pickSide === "left" || displayedSlots.left === null;
  const rightShowsPicker =
    picking === "right" || compareSession?.pickSide === "right" || displayedSlots.right === null;

  const undoOverlayStyle = bothEmpty
    ? layoutStyles.undoOverlayBottom
    : tabs
      ? (activeSide === "left" ? leftShowsPicker : rightShowsPicker)
        ? layoutStyles.undoOverlayBottom
        : layoutStyles.undoOverlayTabs
      : !isVertical
        ? rightShowsPicker && !leftShowsPicker
          ? layoutStyles.undoOverlayBottomRight
          : leftShowsPicker && !rightShowsPicker
            ? layoutStyles.undoOverlayBottomLeft
            : layoutStyles.undoOverlayTop
        : rightShowsPicker && !leftShowsPicker
          ? layoutStyles.undoOverlayBottom
          : layoutStyles.undoOverlayTop;

  const undoBanner = undoSnapshot ? (
    <View style={undoOverlayStyle} pointerEvents="box-none">
      <View style={layoutStyles.undoPill}>
        <Icon name="Undo2" size={14} color={theme.colors.foregroundMuted} />
        <Text style={layoutStyles.undoLabel}>{t("undo.message")}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("undo.action")}
          style={layoutStyles.undoAction}
          onPress={handleUndo}
        >
          <Text style={layoutStyles.undoActionText}>{t("undo.action")}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          style={layoutStyles.undoDismiss}
          onPress={dismissUndo}
        >
          <Icon name="X" size={13} color={theme.colors.foregroundMuted} />
        </Pressable>
      </View>
    </View>
  ) : null;

  const renderSide = (side: Side, hidden: boolean, showFocusIndicator: boolean): ReactNode => {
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
          hasSavedPairs={hasSavedPairs}
          hasPinnedPairs={hasPinnedPairs}
          onOpenPairs={openPairsModal}
          onOpenNative={handleOpenNative}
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
          hasSavedPairs={hasSavedPairs}
          hasPinnedPairs={hasPinnedPairs}
          onOpenPairs={openPairsModal}
          onOpenNative={handleOpenNative}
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
        canSecondOpinion={picking === null && compareSession === null}
        canSwap={canSwap}
        showSwapInMenu={tabs}
        pairPinned={currentPairPinned}
        hasSavedPairs={hasSavedPairs}
        hasPinnedPairs={hasPinnedPairs}
        active={showFocusIndicator && activeSide === side}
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

  const newSessionBanner = pendingNative ? (
    <NewSessionBanner
      pending={pendingNative}
      slots={slots}
      leftWorkspaceKey={leftWorkspaceKey}
      rightWorkspaceKey={rightWorkspaceKey}
      orientation={orientation}
      fallbackHostId={host.id}
      theme={theme}
      t={t}
      onOpen={handleOpenNewSession}
      onDismiss={dismissNativeSession}
    />
  ) : null;

  // The banner sits above the measured body, so it pushes the panes down without skewing the
  // divider. All three layouts share this frame to keep LayoutPersistence mounted.
  const frame = (children: ReactNode) => (
    <View style={layoutStyles.root}>
      {newSessionBanner}
      <View style={layoutStyles.body} onLayout={onLayout}>
        <LayoutPersistence />
        {children}
      </View>
    </View>
  );

  if (bothEmpty && !layoutLoaded && !waitedForLayout) return frame(null);

  // Both sides empty: one clean picker (zero duplicate list, zero extra button).
  if (bothEmpty) {
    const initialSide = picking ?? "left";
    return frame(
      <>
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
            pinnedPairs={pinnedPairs}
            onOpenPair={handleOpenPair}
            onTogglePinPair={handleTogglePinPair}
            onOpenNative={handleOpenNative}
            styles={slotStyles}
            theme={theme}
            layout={layout}
            onCancel={cancelPicking}
            onPick={pickTarget}
          />
        </View>
        {undoBanner}
      </>,
    );
  }

  // Tabs (phone, side by side) and maximize show one side only. The tree below never changes
  // shape: the other side is hidden, not unmounted, and temporarily hides its composer so Paseo
  // does not clear attention alerts on hidden conversations while preserving drafts in useDraftStore.
  const effectiveMaximized = compact ? null : maximized;
  const solo: Side | null = tabs
    ? activeSide
    : effectiveMaximized && displayedSlots[effectiveMaximized]
      ? effectiveMaximized
      : null;
  const showFocusIndicator = !compact && solo === null && displayedSlots.left !== null && displayedSlots.right !== null;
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
    const webFocusProps =
      Platform.OS === "web"
        ? ({
            onPointerDownCapture: () => setActiveSideState(side),
            onFocusCapture: () => setActiveSideState(side),
          } as object)
        : {};
    return (
      <View
        ref={side === "left" ? leftPaneRef : rightPaneRef}
        onTouchStart={() => setActiveSideState(side)}
        {...webFocusProps}
        style={[layoutStyles.pane, { flexGrow: solo === side ? 1 : grow }, hidden ? hiddenStyle : null]}
      >
        {keep ? renderSide(side, hidden, showFocusIndicator) : null}
      </View>
    );
  };

  return frame(
    <>
      {tabs ? (
        <SideTabs
          active={activeSide}
          slots={displayedSlots}
          leftRef={leftRef}
          rightRef={rightRef}
          preferAgentTitle={sameWorkspace}
          fallbackHostId={host.id}
          theme={theme}
          styles={slotStyles}
          onSelect={setActiveSideState}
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
        compact={compact}
        theme={theme}
        t={t}
        onClose={closeForward}
      />
      <SecondOpinionModal
        request={opinionRequest}
        currentHostId={host.id}
        compact={compact}
        theme={theme}
        t={t}
        onClose={closeSecondOpinion}
        onCreated={handleOpinionCreated}
      />
      <BroadcastModal
        request={broadcastRequest}
        currentHostId={host.id}
        theme={theme}
        t={t}
        onClose={closeBroadcast}
      />
      <PairsModal
        open={pairsModalOpen}
        onOpenChange={setPairsModalOpen}
        recentPairs={recentPairs}
        pinnedPairs={pinnedPairs}
        fallbackHostId={host.id}
        compact={compact}
        theme={theme}
        onOpenPair={handleOpenPair}
        onTogglePin={handleTogglePinPair}
      />
      {undoBanner}
    </>,
  );
}
