<p align="center">
  <img src="assets/icon.png" alt="Split view icon" width="88" />
</p>

<h1 align="center">Split view (paseo-split-view)</h1>

<p align="center">
  Lightweight, client-only split view for two <a href="https://paseo.sh">Paseo</a> conversations across workspaces and connected devices — desktop, tablet, and mobile.
</p>

<p align="center">
  <a href="https://paseo.sh/plugins/berbere2gaule/split-view">Paseo Store</a> ·
  <a href="OVERVIEW.md">Store overview (EN)</a> ·
  <a href="OVERVIEW.fr.md">Présentation (FR)</a> ·
  <a href="LICENSE">MIT License</a>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="Split view in Paseo: send a conversation, pick a second one, swap, read-only, stacked" width="100%" />
</p>

<p align="center">
  <a href="assets/demo-en.mp4">Watch in HD (MP4)</a> ·
  <a href="assets/screenshot-en.png">Screenshot</a>
</p>

## Features

- **Cross-workspace & multi-device**: open any two live conversations across local computers, remote VPS instances, and other connected Paseo daemons, with clear offline and unavailable states.
- **Compare with… & explicit placement**: anchor the current conversation from the workspace header menu or Command Center and pick a second one (cancelling restores your previous pair untouched), or send directly to the left, right, top, or bottom (`Ctrl+Alt+Arrow` / `Cmd+Option+Arrow`).
- **Linked conversations (parent ↔ subagents)**: compact header badge surfacing active subagents, parent links, and background processes, with one-tap opening in the opposite pane.
- **Side-by-side or stacked**: drag the divider to resize (independent ratios saved per orientation), double-click/double-tap (`Ctrl+Shift+0` / `Cmd+Shift+0`) for 50/50, or use the centered divider pill to swap both sides (`Ctrl+Shift+X` / `Cmd+Shift+X`) and toggle side-by-side ↔ stacked (`Ctrl+Shift+L` / `Cmd+Shift+L`). On phones, switch freely between tabs and stacked split.
- **Watch mode per conversation**: hide a conversation's composer (`Ctrl+Shift+1` / `Ctrl+Shift+2`) while keeping permission prompts interactive and preserving unread attention alerts and drafts.
- **Forward the last reply across panes**: from a conversation's **⋯** menu, preview and edit the agent's latest reply, insert it into the other pane's draft, send it queued across hosts, or copy it.
- **Sidebar-aligned picker with filters, creation & recent pairs**: instant search, one-tap recent pairs, **Filter & display** modal (device, project, provider, status; group by project or device; sort by activity or title), and **+** to create a new conversation by project folder with provider & model selection.
- **A pane in the workspace on desktop**: **Show another conversation in this workspace…** (`Ctrl+Shift+O` / `Cmd+Shift+O`) opens a conversation from any workspace or device as a resizable Paseo pane, beside your files and terminals.
- **100% client-only & bilingual**: zero daemon subprocess, zero shell execution, zero external network calls. Automatically follows Paseo's English / French language setting.

## Install

Requires **Paseo 0.21.5 or newer**.

Install **Split view** from the [Paseo Plugin Store](https://paseo.sh/plugins/berbere2gaule/split-view), or via CLI:

```bash
paseo plugin add github:Berbere2Gaule/paseo-split-view
```

## Development

```bash
npm install
npm run typecheck
npm test
```

Store media are generated, not captured: the Remotion project in `video/` renders the screenshots, the demo videos and this README's GIF (`cd video && npm install && npm run render`).

## License

[MIT](LICENSE)
