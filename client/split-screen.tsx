import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginScreenProps, WorkspaceRef } from "@getpaseo/plugin/client";
import { useActionHandler, useActionScope, useAgent } from "@getpaseo/plugin/client";
import { Icon, useToast } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Text, View, type LayoutChangeEvent } from "react-native";
import { DEFAULT_RATIO } from "../shared/settings";
import { BroadcastModal, type BroadcastRequest } from "./broadcast-modal";
import { clampForSize, Divider, DividerLine, SeamControls, type SeamAction } from "./divider";
import { ForwardAnswerModal, type ForwardRequest } from "./forward-modal";
import { useSplitTranslation } from "./i18n";
import { NewSessionBanner } from "./new-session-banner";
import type { PickedConversation } from "./picker";
import { PairsModal } from "./recent-pairs";
import { SitePane, useOnScreen } from "./site-pane";
import { SecondOpinionModal, type SecondOpinionRequest } from "./second-opinion-modal";
import { SwitchProviderModal, type SwitchProviderRequest } from "./switch-provider-modal";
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
  closeSite,
  commitCompare,
  consumePendingSecondOpinion,
  cycleComposerMode,
  dismissNativeSession,
  dismissUndo,
  focusSide,
  getSite,
  getSlots,
  getSplitUi,
  isPairPinned,
  isSiteCovered,
  LayoutPersistence,
  normalizeTarget,
  openPair,
  openPickerForSide,
  openSite,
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
  usePendingSecondOpinion,
  usePinnedPairs,
  useRecentPairs,
  useSite,
  useSplitOrientation,
  useSplitRatios,
  useSplitSlots,
  useSplitUi,
  useUndoSnapshot,
  visibleSlotsFor,
  type AgentTarget,
  type PendingNativeSession,
  type RecentPair,
  type Side,
  type Slots,
} from "./store";
import { ActionButton, IconButton, LINE_ICON, textSize, TOUCH } from "./ui";

export const SCREEN_ID = "split";
export const SCOPE = "split";

const hiddenStyle = { display: "none" } as const;
const shownStyle = { flex: 1, minWidth: 0, minHeight: 0 } as const;
/** Over the other side and the divider, for the full screen of a site on the web. */
const frontStyle = { zIndex: 1000 } as const;
const hasUseToast = typeof useToast === "function";
const UNDO_TIMEOUT_MS = 8000;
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
  const site = useSite();
  const storedOrientation = useSplitOrientation();
  // On a phone, a site and a conversation take turns in the tabs, never one above the other.
  const orientation = layout.compact && site ? "horizontal" : storedOrientation;
  const rawRatio = ratios[orientation];
  const composerModes = useComposerModes();
  const recentPairs = useRecentPairs();
  const pinnedPairs = usePinnedPairs();
  const undoSnapshot = useUndoSnapshot();
  const pendingNative = usePendingNativeSession();
  const pendingOpinion = usePendingSecondOpinion();
  const { picking, compareSession, activeSide, maximized } = useSplitUi();
  const [forwardFrom, setForwardFrom] = useState<Side | null>(null);
  const [opinionRequest, setOpinionRequest] = useState<SecondOpinionRequest | null>(null);
  const [switchProviderRequest, setSwitchProviderRequest] = useState<SwitchProviderRequest | null>(
    null,
  );
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [pairsModalOpen, setPairsModalOpen] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const rootRef = useRef<View | null>(null);
  const [siteFullScreen, setSiteFullScreen] = useState(false);
  const onScreen = useOnScreen(rootRef, host.id, site !== null);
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
  const slotStyles = useSlotStyles(theme);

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
      undoBar: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: TOUCH ? 2 : 6,
        borderBottomWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface2,
      },
      undoLabel: {
        color: theme.colors.foreground,
        fontSize: textSize(theme),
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

  // What is stored under a site is not on screen: no action may reach it.
  const reachableSlots = useMemo(() => visibleSlotsFor(slots, null, site), [slots, site]);
  const slotsRef = useRef(reachableSlots);
  slotsRef.current = reachableSlots;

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
  const displayedSlots = useMemo<Slots>(
    () => visibleSlotsFor(slots, compareSession, site),
    [compareSession, slots, site],
  );
  /** Side where the site shows. Null while a picker or a compare session covers it. */
  const siteSide = site && !isSiteCovered(site, { picking, compareSession }) ? site.side : null;
  /** Side the site belongs to, also while its own picker is open over it. */
  const siteHome = site && !compareSession ? site.side : null;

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
        // Already on screen: its row is disabled, so this only guards a late press.
        if (!commitCompare(activeCompare, target, host.id)) return;
        focusSide(side, false);
        return;
      }
      assign(side, target);
    },
    [assign, host.id],
  );

  const handleOpenSite = useCallback(
    (side: Side, workspace: WorkspaceRef) => openSite(side, workspace, host.id),
    [host.id],
  );
  const handleCloseSite = useCallback(() => closeSite(host.id), [host.id]);
  const handlePickOverSite = useCallback(() => {
    const current = getSite();
    if (current) openPickerForSide(current.side);
  }, []);
  const handleMaximizeSite = useCallback(() => {
    const current = getSite();
    if (current) toggleMaximizedState(current.side);
  }, []);
  const handleFocusSite = useCallback(() => {
    const current = getSite();
    if (current) setActiveSideState(current.side);
  }, []);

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

  // Consume a Second opinion / Fork request triggered from outside Split view (e.g. Sidebar+ bridge).
  useEffect(() => {
    if (!pendingOpinion) return;
    const target = consumePendingSecondOpinion();
    if (!target) return;
    const current = getSlots();
    const covering = getSite();
    if (covering && sameTarget(current[covering.side], target, host.id)) closeSite(host.id);
    if (sameTarget(current.left, target, host.id)) {
      setOpinionRequest({ source: target, toSide: "right", replacing: current.right });
    } else if (sameTarget(current.right, target, host.id)) {
      setOpinionRequest({ source: target, toSide: "left", replacing: current.left });
    } else {
      setOpinionRequest({
        source: target,
        toSide: "right",
        replacing: current.right,
        placeSource: true,
      });
    }
  }, [pendingOpinion, host.id]);

  const closeSecondOpinion = useCallback(() => setOpinionRequest(null), []);
  const closeSwitchProvider = useCallback(() => setSwitchProviderRequest(null), []);
  const handleOpinionCreated = useCallback(
    (request: SecondOpinionRequest, created: AgentTarget) => {
      // Read the store, not a render: the pair can be swapped or left while the agent is created.
      const current = getSlots();
      if (
        request.placeSource &&
        !sameTarget(current.left, request.source, host.id) &&
        !sameTarget(current.right, request.source, host.id)
      ) {
        openPair({ left: request.source, right: created }, host.id);
        focusSide("right", false);
        return;
      }
      assign(sideFacing(current, request.source, request.toSide, host.id), created);
    },
    [assign, host.id],
  );

  const swap = useCallback(() => {
    const ui = getSplitUi();
    // Allow swapping whenever at least one conversation is open and no picker/compare is active.
    if (
      ui.picking !== null ||
      ui.compareSession !== null ||
      (slotsRef.current.left === null && slotsRef.current.right === null && !getSite())
    ) {
      return;
    }
    swapSlotsAndModes();
    setFlipped((value) => !value);
    swapSplitUi();
  }, []);

  const handleToggleOrientation = useCallback(() => {
    // Nothing would change on screen: a phone keeps a site in the tabs.
    if (compact && getSite()) return;
    setMaximizedState(null);
    toggleOrientation();
  }, [compact]);

  const handleOpenLinked = useCallback(
    (fromSide: Side, target: AgentTarget) => {
      const destSide = other(fromSide);
      const activeCompare = getSplitUi().compareSession;
      if (activeCompare) {
        if (commitCompare(activeCompare, target, host.id)) focusSide(activeCompare.pickSide, false);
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
        const toSide = other(side);
        if (source) {
          setOpinionRequest({
            source,
            toSide,
            // Also the one under a site, which the user does not see.
            replacing: getSlots()[toSide],
          });
        }
      },
      onSwitchProvider: (side) => {
        const target = slotsRef.current[side];
        if (target) setSwitchProviderRequest({ target });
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
    if (slotsRef.current[ui.activeSide] || getSite()?.side === ui.activeSide) {
      setMaximizedState(ui.activeSide);
    }
    else if (slotsRef.current.left) setMaximizedState("left");
    else if (slotsRef.current.right) setMaximizedState("right");
    else setMaximizedState(getSite()?.side ?? null);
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

  const bothEmpty = displayedSlots.left === null && displayedSlots.right === null && !site;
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
    (displayedSlots.left !== null || displayedSlots.right !== null || site !== null) &&
    picking === null &&
    compareSession === null;
  const tabs = compact && !isVertical;

  const undoBanner = undoSnapshot ? (
    <View style={layoutStyles.undoBar}>
      <Icon name="Undo2" size={LINE_ICON} color={theme.colors.foregroundMuted} />
      <Text style={layoutStyles.undoLabel}>{t("undo.message")}</Text>
      <ActionButton small label={t("undo.action")} theme={theme} onPress={handleUndo} />
      <IconButton icon="X" title={t("common.close")} theme={theme} onPress={dismissUndo} />
    </View>
  ) : null;

  const renderSide = (side: Side, hidden: boolean, showFocusIndicator: boolean): ReactNode => {
    const target = displayedSlots[side];
    const oppositeTarget = displayedSlots[other(side)];
    const refForSide = side === "left" ? leftRef : rightRef;
    const isComparePickSide = compareSession?.pickSide === side;

    if (siteSide === side) return null;
    if (picking === side || isComparePickSide) {
      return (
        <PickerSlot
          side={side}
          orientation={orientation}
          subtitle={isComparePickSide ? compareSubtitle : undefined}
          cancellable={isComparePickSide || target !== null || site?.side === side}
          marks={marks}
          otherTarget={oppositeTarget}
          otherLocked={isComparePickSide}
          fallbackHostId={host.id}
          hasSavedPairs={hasSavedPairs}
          hasPinnedPairs={hasPinnedPairs}
          onOpenPairs={openPairsModal}
          onOpenNative={handleOpenNative}
          onOpenSite={handleOpenSite}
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
          onOpenSite={handleOpenSite}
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
        besideSite={siteSide === other(side)}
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

  // The banners sit above the measured body, so they push the panes down without skewing the
  // divider or covering search bars / composers. All layouts share this frame to keep LayoutPersistence mounted.
  const frame = (children: ReactNode) => (
    <View ref={rootRef} collapsable={false} style={layoutStyles.root}>
      {newSessionBanner}
      {undoBanner}
      <View style={layoutStyles.body} onLayout={onLayout}>
        <LayoutPersistence />
        {children}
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
      <SwitchProviderModal
        request={switchProviderRequest}
        currentHostId={host.id}
        compact={compact}
        theme={theme}
        t={t}
        onClose={closeSwitchProvider}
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
    </View>
  );

  if (bothEmpty && !layoutLoaded && !waitedForLayout) return frame(null);

  // Both sides empty: one clean picker (zero duplicate list, zero extra button).
  if (bothEmpty) {
    const initialSide = picking ?? "left";
    return frame(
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
          hasSavedPairs={hasSavedPairs}
          hasPinnedPairs={hasPinnedPairs}
          onOpenPair={handleOpenPair}
          onTogglePinPair={handleTogglePinPair}
          onOpenPairs={openPairsModal}
          onOpenNative={handleOpenNative}
          onOpenSite={handleOpenSite}
          styles={slotStyles}
          theme={theme}
          layout={layout}
          onCancel={cancelPicking}
          onPick={pickTarget}
        />
      </View>,
    );
  }

  // Tabs (phone, side by side) and maximize show one side only. The tree below never changes
  // shape: the other side is hidden, not unmounted, and temporarily hides its composer so Paseo
  // does not clear attention alerts on hidden conversations while preserving drafts in useDraftStore.
  const effectiveMaximized = compact ? null : maximized;
  const filled = (side: Side) => displayedSlots[side] !== null || siteHome === side;
  const solo: Side | null = tabs
    ? activeSide
    : effectiveMaximized && filled(effectiveMaximized)
      ? effectiveMaximized
      : null;
  const showFocusIndicator = !compact && solo === null && filled("left") && filled("right");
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
    // React Native Web drops the `Capture` variants of these two.
    const webFocusProps =
      Platform.OS === "web"
        ? ({
            onPointerDown: () => setActiveSideState(side),
            onFocus: () => setActiveSideState(side),
          } as object)
        : {};
    return (
      <View
        ref={side === "left" ? leftPaneRef : rightPaneRef}
        onTouchStart={() => setActiveSideState(side)}
        {...webFocusProps}
        style={[
          layoutStyles.pane,
          { flexGrow: solo === side ? 1 : grow },
          hidden ? hiddenStyle : null,
          siteFullScreen && siteSide === side ? frontStyle : null,
        ]}
      >
        {keep ? renderSide(side, hidden, showFocusIndicator) : null}
        {/* Kept mounted under a picker, so that cancelling finds the page where it was. */}
        {site?.side === side ? (
          <View style={siteSide === side ? shownStyle : hiddenStyle}>
            <SitePane
              workspace={site.workspace}
              live={onScreen && siteSide === side && !hidden}
              active={showFocusIndicator && activeSide === side}
              compact={compact}
              maximized={effectiveMaximized === side}
              styles={slotStyles}
              theme={theme}
              layout={layout}
              onPick={handlePickOverSite}
              onToggleMaximize={handleMaximizeSite}
              onClose={handleCloseSite}
              onFocus={handleFocusSite}
              onFullScreen={setSiteFullScreen}
            />
          </View>
        ) : null}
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
          siteSide={siteHome}
          canStack={site === null}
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
          isVertical ? (
            <Divider ratio={ratio} size={axisSize} orientation="vertical" theme={theme} />
          ) : (
            <DividerLine theme={theme} />
          )
        ) : null}
        {renderPane(flipped ? "left" : "right")}
        {showSeam && !isVertical ? (
          <Divider ratio={ratio} size={size.width} orientation="horizontal" overlay theme={theme} />
        ) : null}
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
    </>,
  );
}
