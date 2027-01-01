import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { PluginScreenProps, WorkspaceRef } from "@getpaseo/plugin/client";
import { useWorkspace } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import {
  Component,
  memo,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useSplitTranslation } from "./i18n";
import type { SlotStyles } from "./slot-header";
import { isHostOffline, useEasyBrowser, useHostInfo, workspaceLabelOf } from "./status";
import { useDividerDragging, useSidebarScreen } from "./store";
import {
  ActionButton,
  HINT_ICON,
  IconButton,
  LINE_ICON,
  LineIcon,
  pressable,
} from "./ui";

type Theme = PluginScreenProps["theme"];

/** One site at a time, so one place: turning the tablet or swapping the sides keeps its page. */
const VIEW_ID = "split-view";
const isWeb = Platform.OS === "web";
const ON_SCREEN_CHECK_MS = 1000;
/** How deep the full screen of a site can be in what Easy Browser draws. */
const FULL_SCREEN_DEPTH = 4;

const fillAbove = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 2 } as const;

/** The parts of the DOM used on the web: this project is compiled without its types. */
interface WebNode {
  readonly children: ArrayLike<WebNode>;
  contains(node: unknown): boolean;
}
interface WebObserver {
  observe(node: unknown, options?: object): void;
  disconnect(): void;
}
interface WebGlobals {
  readonly document: { readonly activeElement: unknown };
  readonly IntersectionObserver: new (
    told: (entries: readonly { readonly isIntersecting: boolean }[]) => void,
  ) => WebObserver;
  readonly MutationObserver: new (told: () => void) => WebObserver;
  getComputedStyle(node: WebNode): { readonly position: string };
  addEventListener(type: "blur", listener: () => void): void;
  removeEventListener(type: "blur", listener: () => void): void;
}
const web = globalThis as unknown as WebGlobals;

/**
 * Whether Split view is really on screen. Paseo keeps the screens it hides mounted, and does not tell
 * them. On the web, one that is hidden is never in view. In the apps, the sidebar row knows, unless
 * the user hid it: a hidden screen then has no size.
 */
export function useOnScreen(root: RefObject<View | null>, hostId: string, asked: boolean): boolean {
  const [seen, setSeen] = useState(!isWeb);
  const reported = useSidebarScreen(hostId);
  const measuring = asked && !isWeb && reported === null;
  useEffect(() => {
    if (!asked || !isWeb) return;
    const watcher = new web.IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last) setSeen(last.isIntersecting);
    });
    watcher.observe(root.current);
    return () => watcher.disconnect();
  }, [asked, root]);
  // The row can go away while the screen is hidden: what it last said holds until the next measure.
  useEffect(() => {
    if (!isWeb && reported !== null) setSeen(reported);
  }, [reported]);
  useEffect(() => {
    if (!measuring) return;
    const look = () =>
      root.current?.measure((_x, _y, width, height) => setSeen(width > 0 && height > 0));
    look();
    const timer = setInterval(look, ON_SCREEN_CHECK_MS);
    return () => clearInterval(timer);
  }, [measuring, root]);
  return isWeb ? seen : (reported ?? seen);
}

/** A press inside a frame never reaches the page around it: the focus leaving the page is the only sign. */
function useFramePress(box: RefObject<View | null>, onPress: () => void) {
  const latest = useRef(onPress);
  latest.current = onPress;
  useEffect(() => {
    if (!isWeb) return;
    const look = () => {
      const node = box.current as unknown as WebNode | null;
      if (node?.contains(web.document.activeElement)) latest.current();
    };
    // The frame only becomes the active element once the event is over.
    const onBlur = () => setTimeout(look, 0);
    web.addEventListener("blur", onBlur);
    return () => web.removeEventListener("blur", onBlur);
  }, [box]);
}

/**
 * On the web, Easy Browser's full screen is a fixed box inside this side, so the other side and the
 * divider would be drawn over it. Says when it is open, for the side to come to the front.
 */
function useFullScreen(box: RefObject<View | null>, onChange: (full: boolean) => void) {
  useEffect(() => {
    const root = box.current as unknown as WebNode | null;
    if (!isWeb || !root) return;
    let full = false;
    const hasFixed = (node: WebNode, depth: number): boolean => {
      for (const child of Array.from(node.children)) {
        if (web.getComputedStyle(child).position === "fixed") return true;
        if (depth > 1 && hasFixed(child, depth - 1)) return true;
      }
      return false;
    };
    const look = () => {
      const next = hasFixed(root, FULL_SCREEN_DEPTH);
      if (next === full) return;
      full = next;
      onChange(next);
    };
    look();
    const watcher = new web.MutationObserver(look);
    watcher.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    return () => {
      watcher.disconnect();
      if (full) onChange(false);
    };
  }, [box, onChange]);
}

/** Keeps a failure of Easy Browser to this side: the conversation beside it stays usable. */
class SiteBoundary extends Component<
  {
    /** Another value is another try: a new copy of Easy Browser starts afresh. */
    readonly source: unknown;
    readonly fallback: (retry: () => void) => ReactNode;
    readonly children: ReactNode;
  },
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    console.warn("[split-view] local site", error);
  }

  override componentDidUpdate(previous: { readonly source: unknown }) {
    if (this.state.failed && previous.source !== this.props.source) this.retry();
  }

  private readonly retry = () => this.setState({ failed: false });

  override render() {
    return this.state.failed ? this.props.fallback(this.retry) : this.props.children;
  }
}

/** Takes the mouse while the divider moves, which a frame would keep for itself. */
function DragShield() {
  return useDividerDragging() ? <View style={fillAbove} /> : null;
}

function Notice({
  icon,
  title,
  detail,
  styles,
  theme,
  children,
}: {
  icon: string;
  title: string;
  detail: string;
  styles: SlotStyles;
  theme: Theme;
  children?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={24} color={theme.colors.foregroundMuted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{detail}</Text>
      {children}
    </View>
  );
}

const selectSiteWorkspace = (workspace: PluginWorkspaceSnapshot) => ({
  title: workspace.title,
  name: workspace.name,
  projectDisplayName: workspace.projectDisplayName,
  directory: workspace.directory,
});

/**
 * The local servers of a workspace on one side. Easy Browser draws the list, the site, its bar and
 * its menu; only the header is ours, to put a conversation back or close.
 */
export const SitePane = memo(function SitePane({
  workspace: workspaceRef,
  live,
  active,
  compact,
  maximized,
  styles,
  theme,
  layout,
  onPick,
  onToggleMaximize,
  onClose,
  onFocus,
  onFullScreen,
}: {
  workspace: WorkspaceRef;
  /** Really visible: otherwise the video would go on for nobody. */
  live: boolean;
  active: boolean;
  compact: boolean;
  maximized: boolean;
  styles: SlotStyles;
  theme: Theme;
  layout: PluginScreenProps["layout"];
  onPick(): void;
  onToggleMaximize(): void;
  onClose(): void;
  onFocus(): void;
  onFullScreen(full: boolean): void;
}) {
  const { t } = useSplitTranslation();
  const box = useRef<View | null>(null);
  const entry = useEasyBrowser(workspaceRef.hostId);
  const info = useWorkspace(workspaceRef, selectSiteWorkspace);
  const { labels, statuses, styles: hostStyles, multiHost } = useHostInfo();
  useFramePress(box, onFocus);
  useFullScreen(box, onFullScreen);

  const directory = info?.directory ?? null;
  const target = useMemo(
    () => ({ workspaceId: workspaceRef.id, directory }),
    [workspaceRef.id, directory],
  );
  const title = t("common.localServers");
  const hostLabel = labels.get(workspaceRef.hostId) ?? workspaceRef.hostId;
  const hostStyle = multiHost ? (hostStyles.get(workspaceRef.hostId) ?? null) : null;
  const place = [
    workspaceLabelOf(info) ?? info?.projectDisplayName ?? null,
    multiHost ? hostLabel : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const offline = isHostOffline(statuses.get(workspaceRef.hostId) ?? null);
  const Site = entry?.Site;

  return (
    <View style={styles.fill}>
      <View style={[styles.header, active ? styles.headerActive : null]}>
        {/* As for a conversation, the title is what changes this side. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("picker.title")}: ${title}`}
          {...({ title: t("picker.title") } as object)}
          style={pressable(theme, styles.heading)}
          onPress={onPick}
        >
          <View style={styles.titleLine}>
            <LineIcon>
              <Icon name="Globe" size={LINE_ICON} color={theme.colors.foregroundMuted} />
            </LineIcon>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <LineIcon>
              <Icon name="ChevronDown" size={HINT_ICON} color={theme.colors.foregroundMuted} />
            </LineIcon>
          </View>
          {place ? (
            <View style={styles.subtitleLine}>
              {hostStyle ? (
                <LineIcon>
                  <Icon name={hostStyle.icon} size={HINT_ICON} color={hostStyle.color} />
                </LineIcon>
              ) : null}
              <Text style={styles.subtitle} numberOfLines={1}>
                {place}
              </Text>
            </View>
          ) : null}
        </Pressable>
        <View style={styles.actions}>
          {compact ? null : (
            <IconButton
              icon={maximized ? "Minimize2" : "Maximize2"}
              title={t(maximized ? "slot.restorePanes" : "slot.maximizePane")}
              theme={theme}
              onPress={onToggleMaximize}
            />
          )}
          <IconButton icon="X" title={t("common.close")} theme={theme} onPress={onClose} />
        </View>
      </View>
      <View ref={box} collapsable={false} style={styles.fill}>
        {Site ? (
          <SiteBoundary
            key={workspaceRef.key}
            source={Site}
            fallback={(retry) => (
              <Notice
                icon="TriangleAlert"
                title={t("site.failedTitle")}
                detail={t("site.failedDetail")}
                styles={styles}
                theme={theme}
              >
                <ActionButton label={t("site.retry")} theme={theme} onPress={retry} />
              </Notice>
            )}
          >
            <Suspense fallback={<View style={styles.fill} />}>
              <Site
                viewId={VIEW_ID}
                workspace={target}
                theme={theme}
                layout={layout}
                active={live}
              />
            </Suspense>
          </SiteBoundary>
        ) : offline ? (
          <Notice
            icon="WifiOff"
            title={t("slot.hostOfflineTitle")}
            detail={t("slot.hostOfflineDetail", { host: hostLabel })}
            styles={styles}
            theme={theme}
          />
        ) : (
          <Notice
            icon="Unplug"
            title={t("site.stoppedTitle")}
            detail={t("site.stoppedDetail", { host: hostLabel })}
            styles={styles}
            theme={theme}
          />
        )}
        <DragShield />
      </View>
    </View>
  );
});
