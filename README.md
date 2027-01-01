<p align="center">
  <img src="assets/icon.png" alt="Split view icon" width="88" />
</p>

<h1 align="center">Split view (paseo-split-view)</h1>

<p align="center">
  Lightweight, client-only split view for two <a href="https://paseo.sh">Paseo</a> conversations across workspaces and connected hosts — desktop, tablet, and mobile.
</p>

<p align="center">
  <a href="https://paseo.sh/plugins/berbere2gaule/split-view">Paseo Store</a> ·
  <a href="docs/guide.md">User guide (EN)</a> ·
  <a href="docs/guide.fr.md">Guide (FR)</a> ·
  <a href="OVERVIEW.md">Store overview (EN)</a> ·
  <a href="OVERVIEW.fr.md">Présentation (FR)</a> ·
  <a href="LICENSE">MIT License</a>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="Split view in Paseo: side-by-side across hosts, swap and stacked layout, second opinion, and cross-host picker with Sidebar+" width="100%" />
</p>

<p align="center">
  <a href="assets/screenshot-en.png">Screenshot (EN)</a> ·
  <a href="assets/screenshot-fr.png">Capture (FR)</a>
</p>

> **Companion plugins:** Pairs seamlessly with [**Sidebar+**](https://github.com/Berbere2Gaule/paseo-sidebar-plus) — right-click any workspace in Sidebar+ to send it straight to Split view, see open split badges in the sidebar, and share host icons and colors automatically. With [**Easy Browser**](https://github.com/Berbere2Gaule/paseo-easy-browser) 0.3.0 or newer, a local site can sit next to a conversation.

## Features

- **Cross-workspace & multi-host**: open any two live conversations across local computers, remote VPS instances, and other connected Paseo hosts, with clear offline and unavailable states.
- **Open with another… & direct placement**: anchor the current conversation from the workspace header button (one tap on mobile, compact menu on desktop) or Command Center and pick a second one — cancelling restores your previous pair untouched. Explicit left, right, top, and bottom placement actions remain bindable in **Settings → Shortcuts**.
- **Linked conversations (parent ↔ subagents)**: compact header badge surfacing Paseo subagents, internal provider subagents (with expandable latest-reply preview), parent links, and background processes, with one-tap opening in the opposite pane.
- **Side-by-side or stacked**: drag the divider to resize (independent ratios saved per orientation, adaptive minimum width on portrait tablets), double-click/double-tap (`Ctrl+Shift+0` / `Cmd+Shift+0`) for 50/50, or use the centered divider pill to swap panes (`Ctrl+Shift+X` / `Cmd+Shift+X`) and toggle side-by-side ↔ stacked (`Ctrl+Shift+L` / `Cmd+Shift+L`). On phones, switch freely between tabs and stacked split.
- **Active pane focus & quick undo**: subtle top accent bar on the active conversation (`Ctrl+Shift+O` / `Cmd+Shift+O` to switch pane focus, `Ctrl+Shift+M` / `Cmd+Shift+M` to maximize/restore the active pane), plus an inline **Undo** bar after closing, replacing, or reopening a pair.
- **Read-only mode per conversation**: hide a conversation's composer (`Ctrl+Shift+1` / `Ctrl+Shift+2`) while keeping permission prompts interactive and preserving unread alerts and drafts.
- **Second opinion, switch provider, forward reply & send to both**: from a conversation's **⋯** menu (or from Command Center / Sidebar+), launch **Ask for a second opinion…** to start a new agent in the same workspace (picking provider and model, choosing between **Last reply** and **Whole conversation**, and showing which conversation it will replace). You can also switch a conversation's provider or model in place via **Switch provider…**, edit and send the latest reply with quick prefixes (*Critique*, *Summarize*, *Continue*) into the other pane's composer, send it across hosts, or copy it. Use **Send a message to both…** (`Ctrl+Shift+Y` / `Cmd+Shift+Y`) to send one prompt to both open conversations in parallel.
- **Seamless integration with Sidebar+**: pairs naturally with [Sidebar+](https://github.com/Berbere2Gaule/paseo-sidebar-plus) — right-click or long-press any workspace in Sidebar+ to open it with another, send it to any pane, or ask for a second opinion; Split view headers and picker automatically adopt your Sidebar+ host icons and colors, and Sidebar+ marks workspaces currently open in Split view.
- **A local site beside a conversation**: with [Easy Browser](https://github.com/Berbere2Gaule/paseo-easy-browser) 0.3.0 or newer running on the same host, the picker also offers **Local servers**. Use the site on one side and the conversation on the other, or in two tabs on a phone. One site at a time; it is never saved in your pairs, and it stays on its own workspace when the conversation beside it changes.
- **Pinned & recent pairs**: pin up to 3 recurring pairs and switch to any saved pair from the empty view (capped inline with a *Show all* shortcut), the picker bookmark button, or the **⋯** menu without closing open conversations.
- **Focused picker with separate Filters and Sort & display**: instant search, host tabs, collapsible project/host groups with urgent-status dots, one-tap **Collapse/Expand all**, **pinned projects**, active removable filter chips, separate **Filters** (status, period, collapsible project list, multi-provider, colored workspace labels, pinned workspaces) and **Sort & display** modals (sort by activity, urgency, or A–Z; group by project or host; subagents, subtitles, timestamps), plus **+** to start a new conversation by folder or jump to Paseo's native New workspace screen with a quick-return banner.
- **An extra pane inside a workspace on desktop**: **Add a conversation in this workspace…** opens a conversation from any workspace or host as a resizable Paseo pane beside your files and terminals, with persisted read-only mode.
- **100% client-only & multilingual**: zero daemon subprocess, zero shell execution, zero external network calls. Automatically follows Paseo's language setting (EN, FR, ES, PT-BR, ZH-CN, JA, KO, RU).

## Install

Requires **Paseo 0.23.0 or newer**.

Install **Split view** from the [Paseo Plugin Store](https://paseo.sh/plugins/berbere2gaule/split-view), or via CLI:

```bash
paseo plugin add github:Berbere2Gaule/paseo-split-view
```

See the [User guide](docs/guide.md) ([Guide utilisateur FR](docs/guide.fr.md)) for a quick walkthrough and full keyboard shortcut list.

## Development

```bash
npm install
npm run typecheck
npm test
```

## License

[MIT](LICENSE)
