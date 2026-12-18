import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Icon } from "./icons";
import { STRINGS, type Lang } from "./strings";
import {
  AREA_H,
  AREA_W,
  C,
  Caption,
  CAPTION_BAND,
  ConversationPane,
  Cursor,
  DIV,
  FONT,
  H,
  headerButton,
  menuItemY,
  MENU,
  PANE,
  Picker,
  PICKER_ROW0,
  PICKER_ROW_H,
  ScreenTopBar,
  SEAM,
  Sidebar,
  SIDEBAR,
  SPLIT_BUTTON,
  TOP,
  W,
  WorkspaceView,
  type Rect,
} from "./ui";

export const FPS = 30;

/** Key moments, in frames. */
const T = {
  buttonClick: 40,
  menuOpen: [42, 50],
  itemClick: 88,
  toSplit: [94, 108],
  rowClick: 178,
  rowSwap: [180, 192],
  swapClick: 262,
  swapAnim: [264, 288],
  eyeClick: 372,
  eyeAnim: [374, 390],
  layoutClick: 470,
  layoutAnim: [472, 500],
  outro: [566, 584],
  end: 660,
} as const;

export const DURATION = T.end;
export const HEIGHT = H + CAPTION_BAND;

const CAPTIONS: Array<[number, number]> = [
  [6, 94],
  [108, 196],
  [200, 296],
  [300, 396],
  [400, 556],
];

const CLICKS = [T.buttonClick, T.itemClick, T.rowClick, T.swapClick, T.eyeClick, T.layoutClick];

const ease = Easing.bezier(0.4, 0, 0.2, 1);

function tween(frame: number, [from, to]: readonly [number, number], a = 0, b = 1) {
  return interpolate(frame, [from, to], [a, b], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function lerpRect(a: Rect, b: Rect, p: number): Rect {
  return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, w: a.w + (b.w - a.w) * p, h: a.h + (b.h - a.h) * p };
}

/** Cursor tip position: eased moves between key points [frame, x, y]. */
function cursorAt(frame: number, keys: Array<[number, number, number]>) {
  if (frame <= keys[0][0]) return { x: keys[0][1], y: keys[0][2] };
  for (let i = 1; i < keys.length; i++) {
    const [f1, x1, y1] = keys[i];
    if (frame <= f1) {
      const [f0, x0, y0] = keys[i - 1];
      const p = tween(frame, [f0, f1]);
      return { x: x0 + (x1 - x0) * p, y: y0 + (y1 - y0) * p };
    }
  }
  const last = keys[keys.length - 1];
  return { x: last[1], y: last[2] };
}

const button = { x: SPLIT_BUTTON.x + SPLIT_BUTTON.w / 2, y: SPLIT_BUTTON.y + SPLIT_BUTTON.h / 2 };
const menuLeft = { x: MENU.right - MENU.w + 110, y: menuItemY(0) };
const pickerRow = { x: SIDEBAR + PANE.right.x + 170, y: TOP + PICKER_ROW0 + PICKER_ROW_H * 1.5 };
// Seam pill buttons (client/divider.tsx): 24 px, 2 px apart.
const SEAM_BTN = 24;
const swapButton = { x: SEAM.x, y: SEAM.y - (SEAM_BTN + 2) / 2 };
const layoutButton = { x: SEAM.x, y: SEAM.y + (SEAM_BTN + 2) / 2 };
const eye = headerButton(PANE.left, 3);

const CURSOR: Array<[number, number, number]> = [
  [0, 760, 560],
  [12, 760, 560],
  [36, button.x, button.y],
  [50, button.x, button.y],
  [78, menuLeft.x, menuLeft.y],
  [108, menuLeft.x, menuLeft.y],
  [148, pickerRow.x, pickerRow.y],
  [196, pickerRow.x, pickerRow.y],
  [240, swapButton.x, swapButton.y],
  [296, swapButton.x, swapButton.y],
  [338, eye.x, eye.y],
  [400, eye.x, eye.y],
  [442, layoutButton.x, layoutButton.y],
  [502, layoutButton.x, layoutButton.y],
  [544, 1120, 640],
];

function SeamControls({
  frame,
  stacked,
  showSwap,
}: {
  frame: number;
  stacked: boolean;
  showSwap: boolean;
}) {
  const buttons: Array<{ key: "swap" | "layout"; icon: Parameters<typeof Icon>[0]["name"] }> = [];
  if (showSwap) buttons.push({ key: "swap", icon: stacked ? "swapV" : "swapH" });
  buttons.push({ key: "layout", icon: stacked ? "columns2" : "rows2" });
  const layoutP = tween(frame, T.layoutAnim);
  // Fade out the old orientation, fade in the new one.
  const opacity = frame < T.layoutAnim[0] || frame > T.layoutAnim[1] ? 1 : Math.abs(layoutP - 0.5) * 2;
  return (
    <div
      style={{
        position: "absolute",
        left: SEAM.x,
        top: SEAM.y,
        transform: "translate(-50%, -50%)",
        display: "flex",
        flexDirection: stacked ? "row" : "column",
        gap: 2,
        padding: 2,
        borderRadius: SEAM_BTN / 2 + 2,
        background: C.surface1,
        border: `1px solid ${C.border}`,
        color: C.muted,
        opacity,
        zIndex: 20,
      }}
    >
      {buttons.map((b) => (
        <span
          key={b.key}
          style={{
            width: SEAM_BTN,
            height: SEAM_BTN,
            borderRadius: SEAM_BTN / 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={b.icon} size={12} stroke={2} />
        </span>
      ))}
    </div>
  );
}

/** `still`: no cursor and no captions, for the store screenshots. */
export function Demo({ lang, still = false }: { lang: Lang; still?: boolean }) {
  const frame = useCurrentFrame();
  const s = STRINGS[lang];

  const toSplit = tween(frame, T.toSplit);
  const menu = frame >= T.menuOpen[0] && frame < T.toSplit[1] ? tween(frame, T.menuOpen) * (1 - toSplit) : 0;
  const picked = tween(frame, T.rowSwap);
  const swapP = tween(frame, T.swapAnim);
  const readOnly = tween(frame, T.eyeAnim);
  const layoutP = tween(frame, T.layoutAnim);
  const stacked = frame >= (T.layoutAnim[0] + T.layoutAnim[1]) / 2;

  // Where each conversation sits: swap left/right, then stack top/bottom.
  const oauthRect = frame < T.layoutAnim[0] ? lerpRect(PANE.left, PANE.right, swapP) : lerpRect(PANE.right, PANE.bottom, layoutP);
  const p99Rect = frame < T.layoutAnim[0] ? lerpRect(PANE.right, PANE.left, swapP) : lerpRect(PANE.left, PANE.top, layoutP);
  const swapDepth = Math.sin(Math.PI * swapP) * 0.03;

  const cursor = cursorAt(frame, CURSOR);
  const press = CLICKS.reduce((value, click) => (frame >= click && frame < click + 14 ? (frame - click) / 14 : value), 0);
  const cursorOpacity = 1 - tween(frame, [556, 570]);

  const paneBox = (rect: Rect, z: number, scale = 1) => ({
    position: "absolute" as const,
    left: rect.x,
    top: rect.y,
    width: rect.w,
    height: rect.h,
    overflow: "hidden" as const,
    zIndex: z,
    transform: `scale(${scale})`,
    boxShadow: scale < 1 ? "0 18px 40px rgba(0,0,0,0.5)" : undefined,
  });

  const outro = tween(frame, T.outro);

  return (
    <AbsoluteFill style={{ background: "#101211", color: C.fg, fontFamily: FONT, fontSize: 13, WebkitFontSmoothing: "antialiased" }}>
      {still ? null : CAPTIONS.map(([from, to], i) => {
        const opacity = Math.min(tween(frame, [from, from + 8]), 1 - tween(frame, [to - 8, to]));
        return opacity > 0 ? <Caption key={i} text={s.captions[i]} opacity={opacity} /> : null;
      })}
      <div style={{ position: "absolute", width: W, height: H, overflow: "hidden", background: C.surface0, borderBottom: `1px solid ${C.border}` }}>
        <Sidebar s={s} splitActive={toSplit} activeRow={0} />

        {/* 1. A workspace, its header menu */}
        {toSplit < 1 ? (
          <div style={{ opacity: 1 - toSplit }}>
            <WorkspaceView
              s={s}
              buttonPressed={frame >= T.buttonClick && frame < T.toSplit[0]}
              menu={menu}
              hoverItem={frame >= 78 && frame < T.toSplit[1] ? 0 : null}
            />
          </div>
        ) : null}

        {/* 2. The Split view screen */}
        {toSplit > 0 ? (
          <div style={{ position: "absolute", left: SIDEBAR, top: 0, width: AREA_W, height: H, opacity: toSplit }}>
            <ScreenTopBar title={s.splitView} />
            <div style={{ position: "absolute", left: 0, top: TOP, width: AREA_W, height: AREA_H, overflow: "hidden" }}>
              {/* Dividers: vertical side by side, horizontal when stacked */}
              <div style={{ position: "absolute", left: PANE.left.w + DIV / 2, top: 0, width: 1, height: AREA_H, background: C.border, opacity: 1 - layoutP }} />
              <div style={{ position: "absolute", left: 0, top: PANE.top.h + DIV / 2, width: AREA_W, height: 1, background: C.border, opacity: layoutP }} />
              {/* Divider grip, mostly hidden by the seam controls */}
              <div style={{ position: "absolute", left: PANE.left.w + DIV / 2 - 2, top: AREA_H / 2 - 18, width: 4, height: 36, borderRadius: 2, background: C.muted, opacity: 0.35 * (1 - layoutP) }} />
              <div style={{ position: "absolute", left: AREA_W / 2 - 18, top: PANE.top.h + DIV / 2 - 2, width: 36, height: 4, borderRadius: 2, background: C.muted, opacity: 0.35 * layoutP }} />

              <div style={paneBox(oauthRect, 2, 1 - swapDepth)}>
                <ConversationPane id="oauth" s={s} readOnly={0} width={oauthRect.w} />
              </div>

              <div style={paneBox(p99Rect, 1, 1 - swapDepth)}>
                {picked < 1 ? (
                  <div style={{ position: "absolute", inset: 0, opacity: 1 - picked }}>
                    <Picker s={s} />
                  </div>
                ) : null}
                {picked > 0 ? (
                  <div style={{ position: "absolute", inset: 0, opacity: picked }}>
                    <ConversationPane id="p99" s={s} readOnly={readOnly} width={p99Rect.w} />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {toSplit > 0.5 ? (
          <SeamControls frame={frame} stacked={stacked} showSwap={frame >= T.rowSwap[1]} />
        ) : null}

        {still ? null : <Cursor x={cursor.x} y={cursor.y} press={press} opacity={cursorOpacity} />}

      </div>
      {/* 3. Outro */}
      {outro > 0 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `rgba(16,18,17,${0.84 * outro})`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
            zIndex: 200,
          }}
        >
          <div
            style={{
              opacity: outro,
              transform: `translateY(${(1 - outro) * 12}px)`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
            }}
          >
            <Img src={staticFile("icon.png")} style={{ width: 132, height: 132 }} />
            <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -0.3 }}>{s.outroTitle}</div>
            <div style={{ fontSize: 20, color: C.muted }}>{s.outroSub}</div>
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
