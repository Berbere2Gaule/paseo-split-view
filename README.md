<p align="center">
  <img src="assets/icon.png" alt="Split view icon" width="88" />
</p>

<h1 align="center">Split view (paseo-split-view)</h1>

<p align="center">
  Lightweight, client-only split view for two <a href="https://paseo.sh">Paseo</a> conversations across workspaces and connected devices — desktop, tablet, and mobile.
</p>

<p align="center">
  <a href="OVERVIEW.md">Store overview (EN)</a> ·
  <a href="OVERVIEW.fr.md">Présentation (FR)</a> ·
  <a href="LICENSE">MIT License</a>
</p>

<p align="center">
  <img src="assets/screenshot-en.png" alt="Split view in Paseo" width="100%" />
</p>

## Features

- **Cross-workspace & multi-device**: open any two live conversations across local computers, remote VPS instances, and other connected Paseo daemons, with clear offline and unavailable states.
- **Side-by-side or stacked**: drag the divider to resize, double-click/double-tap (`Ctrl+Shift+0` / `Cmd+Shift+0`) for 50/50, swap both sides (`Ctrl+Shift+X` / `Cmd+Shift+X`) or toggle side-by-side ↔ stacked top & bottom (`Ctrl+Shift+L` / `Cmd+Shift+L`). On phones, switch freely between tabs and stacked split.
- **Send from any workspace**: the workspace header menu sends the conversation on screen to the left, right, top, or bottom (`Ctrl+Alt+Arrow` / `Cmd+Option+Arrow`); top / bottom stack the split view.
- **Read-only per conversation**: hide a conversation's composer to give all the height to an agent you are only watching.
- **Sidebar-aligned picker with filters**: instant search plus **Filter & display** modal (filter by device, project, or status; group by project or device; sort by activity or title; toggle subagents, previews, and timestamps).
- **A pane in the workspace on desktop**: **Show another conversation in this workspace…** (`Ctrl+Shift+O` / `Cmd+Shift+O`) opens a conversation from any workspace or device as a resizable Paseo pane, beside your files and terminals.
- **100% client-only & bilingual**: zero daemon subprocess, zero shell execution, zero external network calls. Automatically follows Paseo's English / French language setting.

## Install

Requires **Paseo 0.21.5 or newer**.

```bash
paseo plugin add github:Berbere2Gaule/paseo-split-view
```

## Development

```bash
npm install
npm run typecheck
npm test
```

## License

[MIT](LICENSE)
