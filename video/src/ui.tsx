import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import type { Strings } from "./strings";

/** Paseo's dark theme on desktop, sampled from a real screenshot. */
export const C = {
  sidebar: "#141716",
  surface0: "#181b1a",
  surface1: "#1e2120",
  surface2: "#272a29",
  active: "#1f2120",
  border: "#272a29",
  composerBorder: "#262928",
  tableBorder: "#2f3231",
  bubble: "#434645",
  scrollbar: "#3b3f3e",
  fg: "#e6e8e7",
  fgSoft: "#d2d5d4",
  muted: "#8e9290",
  faint: "#727674",
  dotIdle: "#303332",
  accent: "#7ccba0",
};
export const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
export const MONO = '"Cascadia Mono", "Cascadia Code", Consolas, monospace';

/* ---------- Geometry shared with the timeline (cursor targets) ---------- */

export const W = 1440;
export const H = 900;
export const SIDEBAR = 300;
export const TOP = 36;
export const DIV = 10;
export const STACKED_DIV = 34;
export const AREA_W = W - SIDEBAR; // 1140
export const AREA_H = H - TOP; // 864
export const HEADER = 46;
export const BTN = 26;
export const BTN_GAP = 2;
export const COMPOSER_H = 140;
const WINDOW_CONTROLS_W = 138;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const halfW = (AREA_W - DIV) / 2;
const halfH = (AREA_H - STACKED_DIV) / 2;
/** Pane rectangles inside the split area. */
export const PANE = {
  left: { x: 0, y: 0, w: halfW, h: AREA_H },
  right: { x: halfW + DIV, y: 0, w: halfW, h: AREA_H },
  top: { x: 0, y: 0, w: AREA_W, h: halfH },
  bottom: { x: 0, y: halfH + STACKED_DIV, w: AREA_W, h: halfH },
} satisfies Record<string, Rect>;

/** Centre of the seam controls, in screen coordinates (same in both layouts). */
export const SEAM = { x: SIDEBAR + AREA_W / 2, y: TOP + AREA_H / 2 };

/** Screen position of a header action button (0 = remove, 1 = overflow/open, 2 = maximize, 3 = watch). */
export function headerButton(rect: Rect, fromRight: number) {
  return {
    x: SIDEBAR + rect.x + rect.w - 10 - BTN / 2 - fromRight * (BTN + BTN_GAP),
    y: TOP + rect.y + HEADER / 2,
  };
}

/* ---------- Small pieces ---------- */

const codeInline: CSSProperties = {
  fontFamily: MONO,
  fontSize: 12.5,
  background: C.surface2,
  padding: "1px 5px",
  borderRadius: 4,
  color: C.fg,
};

/** Renders `code` spans written with backticks. */
export function rich(text: string): ReactNode {
  return text.split("`").map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} style={codeInline}>
        {part}
      </span>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

export function Dot({ color, size = 6 }: { color: string; size?: number }) {
  return <span style={{ width: size, height: size, borderRadius: "50%", background: color, flexShrink: 0 }} />;
}

const ellipsis: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 };

/** Windows title-bar buttons, drawn by Paseo's frameless window. */
function WindowControls() {
  const cell = (icon: IconName) => (
    <span style={{ width: WINDOW_CONTROLS_W / 3, height: TOP, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} size={13} stroke={1.4} />
    </span>
  );
  return (
    <div style={{ position: "absolute", right: 0, top: 0, display: "flex", color: C.fgSoft }}>
      {cell("minus")}
      {cell("square")}
      {cell("x")}
    </div>
  );
}

/* ---------- Sidebar ---------- */

const PROJECTS = [
  { badge: "W", color: "#6a70b8", name: "web-app", rows: [0, 1, 2] },
  { badge: "I", color: "#b05c80", name: "infra-ops", rows: [3, 4] },
  { badge: "A", color: "#5f9e86", name: "api-server", rows: [5] },
];

export function Sidebar({ s, splitActive, activeRow }: { s: Strings; splitActive: number; activeRow: number }) {
  const row = (i: number) => (
    <div
      key={i}
      style={{
        margin: "0 8px",
        height: 50,
        padding: "0 10px 0 8px",
        borderRadius: 8,
        background: activeRow === i ? `rgba(31,33,32,${1 - splitActive})` : "transparent",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 4,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Dot color={C.dotIdle} size={7} />
        <span style={{ ...ellipsis, flex: 1, fontSize: 13.5, color: C.fg }}>{s.ws[i]}</span>
        <span style={{ fontSize: 11.5, color: C.muted }}>{s.times[i]}</span>
      </div>
      <div style={{ paddingLeft: 17, color: C.muted }}>
        <Icon name="monitor" size={11} stroke={1.8} />
      </div>
    </div>
  );
  return (
    <aside
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: SIDEBAR,
        height: H,
        background: C.sidebar,
        borderRight: "1px solid #1c1f1e",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ height: TOP, padding: "0 14px 0 16px", display: "flex", alignItems: "center", justifyContent: "space-between", color: C.fgSoft }}>
        <Icon name="sidebar" size={15} stroke={1.6} />
        <div style={{ display: "flex", gap: 14 }}>
          <Icon name="search" size={15} stroke={1.6} />
          <Icon name="plus" size={15} stroke={1.6} />
        </div>
      </div>
      <div
        style={{
          margin: "2px 8px 8px",
          height: 28,
          padding: "0 10px",
          borderRadius: 7,
          display: "flex",
          alignItems: "center",
          gap: 10,
          fontSize: 13.5,
          color: C.fg,
          background: `rgba(31,33,32,${splitActive})`,
        }}
      >
        <Icon name="columns2" size={15} stroke={1.6} />
        {s.splitView}
      </div>
      <div style={{ padding: "6px 14px 6px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: C.muted }}>
        <span>{s.workspaces}</span>
        <Icon name="settings2" size={13} />
      </div>
      {PROJECTS.map((p) => (
        <div key={p.name} style={{ marginBottom: 10 }}>
          <div style={{ height: 34, padding: "0 14px 0 16px", display: "flex", alignItems: "center", gap: 9, fontSize: 13, color: C.fgSoft }}>
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: 4,
                background: p.color,
                color: "#fff",
                fontSize: 10,
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {p.badge}
            </span>
            <span style={{ flex: 1 }}>{p.name}</span>
            <span style={{ color: C.muted }}>
              <Icon name="chevronDown" size={13} />
            </span>
          </div>
          {p.rows.map(row)}
        </div>
      ))}
      <div style={{ flex: 1 }} />
      <div style={{ padding: "0 16px 8px", display: "flex", flexDirection: "column", gap: 6, fontSize: 11.5, color: C.fgSoft }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Icon name="claude" size={12} stroke={2} />
            12 % · 48 %
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Icon name="openai" size={12} stroke={1.6} />
            30 % · 62 %
          </span>
        </div>
      </div>
      <div style={{ height: 38, padding: "0 14px 0 16px", display: "flex", alignItems: "center", justifyContent: "space-between", color: C.muted }}>
        <div style={{ display: "flex", gap: 14 }}>
          <Icon name="folderPlus" size={15} stroke={1.6} />
          <Icon name="rows3" size={15} stroke={1.6} />
          <Icon name="clock" size={15} stroke={1.6} />
          <Icon name="archive" size={15} stroke={1.6} />
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          <Icon name="help" size={15} stroke={1.6} />
          <Icon name="settings" size={15} stroke={1.6} />
        </div>
      </div>
    </aside>
  );
}

/* ---------- Conversations ---------- */

export type ConversationId = "oauth" | "p99";

const userBubble: CSSProperties = {
  alignSelf: "flex-end",
  maxWidth: "85%",
  background: C.bubble,
  borderRadius: 16,
  padding: "10px 16px",
  color: C.fg,
};
const toolLine: CSSProperties = { display: "flex", alignItems: "center", gap: 9, fontSize: 13.5, color: C.muted };
const codeBlock: CSSProperties = {
  fontFamily: MONO,
  fontSize: 12.5,
  lineHeight: 1.55,
  background: C.surface1,
  border: `1px solid ${C.border}`,
  borderRadius: 8,
  padding: "10px 14px",
  color: C.fgSoft,
  whiteSpace: "pre",
  overflow: "hidden",
};
const kw: CSSProperties = { color: "#c99cf0" };
const fn: CSSProperties = { color: "#7fb4f0" };
const h3: CSSProperties = { fontSize: 15, fontWeight: 600, color: C.fg };

function ToolLine({ text }: { text: string }) {
  return (
    <div style={toolLine}>
      <Icon name="wrench" size={14} stroke={1.6} />
      {text}
    </div>
  );
}

/** Paseo's footer under a finished turn: copy, fork, stats, duration. */
function TurnFooter({ text }: { text: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 13, color: C.muted }}>
      <Icon name="copy" size={14} stroke={1.6} />
      <Icon name="split" size={14} stroke={1.6} />
      <Icon name="chart" size={14} stroke={1.6} />
      <span style={{ marginLeft: -4 }}>{text}</span>
    </div>
  );
}

function OAuthChat({ s }: { s: Strings }) {
  return (
    <>
      <div style={userBubble}>{s.oauth.earlierPrompt}</div>
      <p>{rich(s.oauth.earlierAnswer)}</p>
      <div style={userBubble}>{s.oauth.prompt}</div>
      <ToolLine text={s.oauth.tool} />
      <p>{rich(s.oauth.answer)}</p>
      <div style={codeBlock}>
        <span style={kw}>let</span> inflightRefresh: Promise&lt;TokenPair&gt; | <span style={kw}>null</span> ={" "}
        <span style={kw}>null</span>;{"\n\n"}
        <span style={kw}>export async function</span> <span style={fn}>refreshSession</span>() {"{"}
        {"\n  "}
        <span style={kw}>if</span> (!inflightRefresh) {"{"}
        {"\n    "}inflightRefresh = <span style={fn}>postRefresh</span>().<span style={fn}>finally</span>(() =&gt; {"{"}
        {"\n      "}inflightRefresh = <span style={kw}>null</span>;{"\n    "}
        {"});\n  }\n  "}
        <span style={kw}>return</span> inflightRefresh;{"\n}"}
      </div>
      <ul style={{ paddingLeft: 20, display: "flex", flexDirection: "column", gap: 4 }}>
        {s.oauth.bullets.map((b) => (
          <li key={b}>{rich(b)}</li>
        ))}
      </ul>
      <TurnFooter text={s.oauth.worked} />
    </>
  );
}

function P99Chat({ s }: { s: Strings }) {
  const cell: CSSProperties = { textAlign: "left", padding: "7px 12px", border: `1px solid ${C.tableBorder}`, whiteSpace: "nowrap" };
  const th: CSSProperties = { ...cell, background: C.surface2, fontWeight: 600 };
  const rows: Array<[string, string, string, string]> = [
    ["/api/v2/events", "82 ms", "640 ms", "Seq Scan"],
    ["/api/v2/auth/refresh", "24 ms", "26 ms", s.p99.healthy],
    ["/api/v2/projects", "41 ms", "43 ms", s.p99.healthy],
  ];
  return (
    <>
      <div style={userBubble}>{s.p99.earlierPrompt}</div>
      <ToolLine text={s.p99.earlierTool} />
      <p>{rich(s.p99.earlierAnswer)}</p>
      <div style={userBubble}>{s.p99.prompt}</div>
      <ToolLine text={s.p99.tool} />
      <div style={h3}>{s.p99.rootCause}</div>
      <p>{rich(s.p99.answer)}</p>
      <table style={{ borderCollapse: "collapse", fontSize: 13.5 }}>
        <thead>
          <tr>
            {s.p99.cols.map((c) => (
              <th key={c} style={th}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([route, before, after, cause]) => (
            <tr key={route}>
              <td style={cell}>{rich(`\`${route}\``)}</td>
              <td style={cell}>{before}</td>
              <td style={cell}>{after}</td>
              <td style={cell}>{cause}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={h3}>{s.p99.fix}</div>
      <div style={codeBlock}>
        <span style={kw}>CREATE INDEX CONCURRENTLY</span> idx_audit_org_kind_created{"\n  "}
        <span style={kw}>ON</span> audit_logs (org_id, kind, created_at <span style={kw}>DESC</span>);
      </div>
      <TurnFooter text={s.p99.worked} />
    </>
  );
}

export const CONVERSATIONS = {
  oauth: {
    titleIndex: 0,
    project: "web-app",
    host: "workstation",
    provider: "claude",
    model: "Opus 5.5",
    effort: "High",
    mode: "Auto mode",
    tokens: "211K / 1M",
    linkedCount: 2,
    Chat: OAuthChat,
  },
  p99: {
    titleIndex: 3,
    project: "infra-ops",
    host: "prod-vps",
    provider: "openai",
    model: "GPT-6.3-Astra",
    effort: "Medium",
    mode: "Auto-review",
    tokens: "231K / 828K",
    linkedCount: 0,
    Chat: P99Chat,
  },
} as const;

/** The chat column: newest messages at the bottom, older ones clipped at the top. */
export function ChatBody({ id, s }: { id: ConversationId; s: Strings }) {
  const { Chat } = CONVERSATIONS[id];
  return (
    <div style={{ position: "relative", flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div style={{ padding: "16px 24px 10px", display: "flex", flexDirection: "column", gap: 14, fontSize: 14, lineHeight: "21px", color: C.fg }}>
        <Chat s={s} />
      </div>
      <div style={{ position: "absolute", right: 3, bottom: 10, width: 4, height: 72, borderRadius: 2, background: C.scrollbar }} />
    </div>
  );
}

function ContextRing() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" strokeWidth="2.6" style={{ display: "block" }}>
      <circle cx="12" cy="12" r="9" stroke={C.surface2} />
      <path d="M12 3a9 9 0 0 1 8.2 5.3" stroke={C.muted} strokeLinecap="round" />
    </svg>
  );
}

export function Composer({
  s,
  id,
  height,
  opacity,
  narrow,
}: {
  s: Strings;
  id: ConversationId;
  height: number;
  opacity: number;
  narrow: boolean;
}) {
  const conv = CONVERSATIONS[id];
  const chip = (icon: IconName, label: string, stroke = 1.6) => (
    <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <Icon name={icon} size={14} stroke={stroke} />
      {label}
      <Icon name="chevronDown" size={11} stroke={1.8} />
    </span>
  );
  return (
    <div style={{ height, overflow: "hidden", flexShrink: 0, opacity }}>
      <div style={{ padding: "10px 16px 18px" }}>
        <div
          style={{
            background: C.surface1,
            border: `1px solid ${C.composerBorder}`,
            borderRadius: 16,
            padding: "15px 16px 10px",
            display: "flex",
            flexDirection: "column",
            gap: 24,
          }}
        >
          <div style={{ ...ellipsis, fontSize: 14, color: C.faint }}>{s.composerPlaceholder}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13, color: C.muted }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <Icon name="plus" size={16} stroke={1.6} />
              {chip(conv.provider === "claude" ? "claude" : "openai", conv.model, conv.provider === "claude" ? 2 : 1.6)}
              {chip("brain", conv.effort)}
              {chip("shield", conv.mode)}
              {narrow ? null : <span>{conv.tokens}</span>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <ContextRing />
              <Icon name="mic" size={16} stroke={1.6} />
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  background: C.bubble,
                  color: C.fg,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="audioLines" size={15} stroke={1.8} />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A conversation as the Split view shows it (same layout as client/slot-header.tsx). */
export function ConversationPane({
  id,
  s,
  readOnly,
  width,
  hasOtherPane = true,
}: {
  id: ConversationId;
  s: Strings;
  /** 0 = full composer, 1 = watch mode. */
  readOnly: number;
  width: number;
  hasOtherPane?: boolean;
}) {
  const conv = CONVERSATIONS[id];
  const on = readOnly > 0.5;
  const labelOpacity = on ? Math.min(1, (readOnly - 0.5) * 2) : 0;
  const button = (icon: IconName) => (
    <span style={{ width: BTN, height: BTN, display: "inline-flex", alignItems: "center", justifyContent: "center", color: C.muted }}>
      <Icon name={icon} size={15} />
    </span>
  );
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", background: C.surface0 }}>
      <div
        style={{
          height: HEADER,
          flexShrink: 0,
          padding: "0 10px",
          borderBottom: `1px solid ${C.border}`,
          background: C.surface1,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.muted }}>
            <Icon name={conv.provider === "claude" ? "claude" : "openai"} size={13} stroke={conv.provider === "claude" ? 2 : 1.6} />
            <span style={{ ...ellipsis, fontSize: 13, color: C.fg }}>{s.ws[conv.titleIndex]}</span>
            <Icon name="chevronDown" size={13} />
          </div>
          <div style={{ ...ellipsis, fontSize: 12, color: C.muted }}>
            {conv.project} · {conv.host}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: BTN_GAP }}>
          {conv.linkedCount > 0 ? (
            <span
              style={{
                height: 22,
                padding: "0 6px",
                borderRadius: 6,
                background: C.surface2,
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 11.5,
                color: C.fg,
                marginRight: 2,
              }}
            >
              <Dot color={C.accent} size={6} />
              <span style={{ color: C.muted, display: "inline-flex" }}>
                <Icon name="gitBranch" size={13} />
              </span>
              {conv.linkedCount}
            </span>
          ) : null}
          <span
            style={{
              height: BTN,
              minWidth: BTN,
              padding: on ? "0 6px" : 0,
              borderRadius: 6,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              background: on ? C.surface2 : "transparent",
              color: on ? C.accent : C.muted,
              fontSize: 12,
              whiteSpace: "nowrap",
            }}
          >
            <Icon name="eye" size={15} />
            {on ? <span style={{ opacity: labelOpacity }}>{s.watchMode}</span> : null}
          </span>
          {button("maximize")}
          {button(hasOtherPane ? "ellipsis" : "open")}
          {button("x")}
        </div>
      </div>
      <ChatBody id={id} s={s} />
      {readOnly < 1 ? (
        <Composer
          s={s}
          id={id}
          height={COMPOSER_H * (1 - readOnly)}
          opacity={Math.max(0, 1 - readOnly * 2.2)}
          narrow={width < 700}
        />
      ) : null}
    </div>
  );
}

/* ---------- Picker (same layout as client/picker.tsx) ---------- */

export const PICKER_ROW0 = HEADER + 64 + 28;
export const PICKER_ROW_H = 74;

export function Picker({ s }: { s: Strings }) {
  const groups: Array<{
    badge: string;
    color: string;
    name: string;
    rows: Array<{ ws: number; host: string; provider: "claude" | "openai"; mark?: boolean }>;
  }> = [
    {
      badge: "W",
      color: "#6a70b8",
      name: "web-app",
      rows: [{ ws: 0, host: "workstation", provider: "claude", mark: true }],
    },
    {
      badge: "I",
      color: "#b05c80",
      name: "infra-ops",
      rows: [
        { ws: 3, host: "prod-vps", provider: "openai" },
        { ws: 4, host: "prod-vps", provider: "openai" },
      ],
    },
    {
      badge: "A",
      color: "#5f9e86",
      name: "api-server",
      rows: [
        { ws: 5, host: "workstation", provider: "claude" },
        { ws: 1, host: "workstation", provider: "claude" },
      ],
    },
  ];
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", background: C.surface0 }}>
      <div
        style={{
          height: HEADER,
          flexShrink: 0,
          padding: "0 10px",
          borderBottom: `1px solid ${C.border}`,
          background: C.surface1,
          display: "flex",
          alignItems: "center",
          gap: 6,
          color: C.muted,
        }}
      >
        <Icon name="listTree" size={14} />
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
          <span style={{ color: C.fg, fontSize: 13 }}>{s.picker.title}</span>
          <span style={{ ...ellipsis, fontSize: 12 }}>{s.picker.compareSub}</span>
        </div>
        <span style={{ width: BTN, height: BTN, display: "inline-flex", alignItems: "center", justifyContent: "center", color: C.muted }}>
          <Icon name="x" size={15} />
        </span>
      </div>
      <div style={{ margin: "12px 12px 4px", height: 36, display: "flex", gap: 6, flexShrink: 0 }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "0 10px",
            borderRadius: 8,
            border: `1px solid ${C.border}`,
            background: C.surface1,
            color: C.faint,
            fontSize: 14,
          }}
        >
          <Icon name="search" size={14} />
          <span style={ellipsis}>{s.picker.search}</span>
        </div>
        <div
          style={{
            width: 36,
            borderRadius: 8,
            border: `1px solid ${C.border}`,
            background: C.surface1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: C.muted,
          }}
        >
          <Icon name="settings2" size={15} />
        </div>
        <div
          style={{
            width: 36,
            borderRadius: 8,
            border: `1px solid ${C.border}`,
            background: C.surface1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: C.muted,
          }}
        >
          <Icon name="plus" size={15} />
        </div>
      </div>
      <div style={{ padding: "8px 12px 12px", display: "flex", flexDirection: "column", gap: 4 }}>
        {groups.map((g) => (
          <div key={g.name} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <div style={{ height: 28, padding: "0 8px", display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.muted }}>
              <span
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: 4,
                  background: g.color,
                  color: "#fff",
                  fontSize: 9.5,
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {g.badge}
              </span>
              <span style={{ flex: 1, color: C.fgSoft }}>{g.name}</span>
              <span>{g.rows.length}</span>
            </div>
            {g.rows.map((r) => (
              <div
                key={r.ws}
                style={{
                  height: PICKER_ROW_H - 2,
                  padding: "0 12px",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <Dot color={C.border} size={8} />
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.muted }}>
                    <Icon name={r.provider} size={13} stroke={r.provider === "claude" ? 2 : 1.6} />
                    <span style={{ ...ellipsis, fontSize: 14, color: C.fg }}>{s.ws[r.ws]}</span>
                    {r.mark ? (
                      <span style={{ fontSize: 11, padding: "1px 6px", borderRadius: 4, background: C.surface2, color: C.muted, whiteSpace: "nowrap" }}>
                        {s.picker.markLeft}
                      </span>
                    ) : null}
                  </div>
                  <div style={{ ...ellipsis, fontSize: 12, color: C.muted }}>
                    {r.host} · {s.ago[r.ws]}
                  </div>
                  <div style={{ ...ellipsis, fontSize: 11, color: C.muted, opacity: 0.78 }}>{s.agentTitles[r.ws]}</div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Top bars ---------- */

/** The bar Paseo draws above a plugin screen. */
export function ScreenTopBar({ title }: { title: string }) {
  return (
    <div
      style={{
        position: "relative",
        height: TOP,
        padding: "0 12px",
        borderBottom: "1px solid #202322",
        background: C.surface0,
        display: "flex",
        alignItems: "center",
        fontSize: 13,
        color: C.fg,
      }}
    >
      {title}
      <span style={{ position: "absolute", right: WINDOW_CONTROLS_W + 28, top: 11, color: C.fgSoft }}>
        <Icon name="x" size={14} stroke={1.5} />
      </span>
      <WindowControls />
    </div>
  );
}

/* ---------- Workspace view (before the split view) ---------- */

export const SPLIT_BUTTON = { x: W - WINDOW_CONTROLS_W - 52 - 136, y: 4, w: 136, h: 28 };
export const MENU = { right: SPLIT_BUTTON.x + SPLIT_BUTTON.w, top: TOP + 4, w: 370, item: 36, sep: 9, pad: 4 };

/** Centre y of a menu entry: 0 compare, 1 left, 2 right, 3 top, 4 bottom, 5 pane. */
export function menuItemY(index: number) {
  const seps = index >= 5 ? 3 : index >= 3 ? 2 : index >= 1 ? 1 : 0;
  return MENU.top + 1 + MENU.pad + index * MENU.item + seps * MENU.sep + MENU.item / 2;
}

export function WorkspaceView({ s, buttonPressed, menu, hoverItem }: { s: Strings; buttonPressed: boolean; menu: number; hoverItem: number | null }) {
  const item = (index: number, icon: IconName, label: string) => (
    <div
      style={{
        height: MENU.item,
        padding: "0 12px",
        borderRadius: 6,
        display: "flex",
        alignItems: "center",
        gap: 12,
        fontSize: 14,
        color: C.fg,
        background: hoverItem === index ? C.surface2 : "transparent",
      }}
    >
      <span style={{ color: C.fgSoft }}>
        <Icon name={icon} size={15} stroke={1.6} />
      </span>
      {label}
    </div>
  );
  const sep = <div style={{ height: 1, margin: "4px -4px", background: C.tableBorder }} />;
  return (
    <div style={{ position: "absolute", left: SIDEBAR, top: 0, width: AREA_W, height: H, background: C.surface0 }}>
      <div
        style={{
          position: "relative",
          height: TOP,
          padding: "0 12px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          fontSize: 13.5,
        }}
      >
        <span style={{ color: C.fg }}>{s.ws[0]}</span>
        <span style={{ color: C.muted }}>web-app</span>
        <span style={{ color: C.muted }}>
          <Icon name="ellipsis" size={16} />
        </span>
        <WindowControls />
      </div>
      <div
        style={{
          position: "absolute",
          left: SPLIT_BUTTON.x - SIDEBAR,
          top: SPLIT_BUTTON.y,
          width: SPLIT_BUTTON.w,
          height: SPLIT_BUTTON.h,
          borderRadius: 8,
          border: `1px solid ${C.tableBorder}`,
          background: buttonPressed ? C.surface2 : C.surface1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 7,
          fontSize: 13,
          color: C.fgSoft,
        }}
      >
        <Icon name="columns2" size={14} stroke={1.6} />
        {s.splitView}
        <Icon name="chevronDown" size={12} stroke={1.8} />
      </div>
      <div style={{ position: "absolute", left: SPLIT_BUTTON.x - SIDEBAR + SPLIT_BUTTON.w + 18, top: 9, color: C.fgSoft }}>
        <Icon name="panelRight" size={18} stroke={1.5} />
      </div>
      <div style={{ height: 40, padding: "0 10px", display: "flex", alignItems: "center", gap: 12, borderBottom: `1px solid ${C.border}` }}>
        <div
          style={{
            height: 28,
            maxWidth: 230,
            padding: "0 10px",
            borderRadius: 8,
            background: C.surface2,
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 13,
            color: C.fg,
          }}
        >
          <Icon name="claude" size={13} stroke={2} />
          <span style={ellipsis}>{s.ws[0]}</span>
          <span style={{ color: C.muted }}>
            <Icon name="x" size={12} />
          </span>
        </div>
        <span style={{ color: C.muted }}>
          <Icon name="plus" size={16} stroke={1.6} />
        </span>
      </div>
      <div style={{ position: "absolute", top: TOP + 40, left: 0, right: 0, bottom: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ width: 800, display: "flex", flexDirection: "column" }}>
          <ChatBody id="oauth" s={s} />
          <Composer s={s} id="oauth" height={COMPOSER_H} opacity={1} narrow={false} />
        </div>
      </div>
      {menu > 0 ? (
        <div
          style={{
            position: "absolute",
            left: MENU.right - SIDEBAR - MENU.w,
            top: MENU.top,
            width: MENU.w,
            padding: MENU.pad,
            borderRadius: 10,
            border: `1px solid ${C.tableBorder}`,
            background: C.surface1,
            boxShadow: "0 10px 28px rgba(0,0,0,0.45)",
            opacity: menu,
            transform: `translateY(${(1 - menu) * -6}px)`,
          }}
        >
          {item(0, "columns2", s.menu.compare)}
          {sep}
          {item(1, "panelLeft", s.menu.left)}
          {item(2, "panelRight", s.menu.right)}
          {sep}
          {item(3, "panelTop", s.menu.top)}
          {item(4, "panelBottom", s.menu.bottom)}
          {sep}
          {item(5, "panelRightOpen", s.menu.pane)}
        </div>
      ) : null}
    </div>
  );
}

/* ---------- Overlays ---------- */

export function Cursor({ x, y, press, opacity }: { x: number; y: number; press: number; opacity: number }) {
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity, pointerEvents: "none", zIndex: 100 }}>
      {press > 0 ? (
        <div
          style={{
            position: "absolute",
            left: -18 - press * 6,
            top: -18 - press * 6,
            width: 36 + press * 12,
            height: 36 + press * 12,
            borderRadius: "50%",
            border: "2px solid rgba(255,255,255,0.7)",
            opacity: 1 - press,
          }}
        />
      ) : null}
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        style={{ display: "block", transform: `scale(${press > 0 && press < 0.35 ? 0.85 : 1})`, transformOrigin: "0 0", filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.6))" }}
      >
        <path d="M3 2 L3 19 L7.5 14.8 L10.6 21.5 L13.4 20.3 L10.3 13.7 L16.5 13.7 Z" fill="#fff" stroke="#111" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export const CAPTION_BAND = 100;

/** Captions live in a band under the app, so they never hide what the video shows. */
export function Caption({ text, opacity }: { text: string; opacity: number }) {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: H,
        height: CAPTION_BAND,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity,
        transform: `translateY(${(1 - opacity) * 8}px)`,
        color: C.fg,
        fontSize: 26,
        fontWeight: 600,
        letterSpacing: 0.1,
      }}
    >
      {text}
    </div>
  );
}
