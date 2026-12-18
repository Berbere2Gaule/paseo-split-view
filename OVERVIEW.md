# Split view

Display two Paseo conversations side by side, even when they belong to different workspaces or different connected devices (local computer, remote VPS, and other Paseo daemons).

## How it works

The plugin adds a dedicated **Split view** screen at the top of the sidebar and a header menu on each workspace:

- **Cross-workspace and multi-device**: pick any two live conversations across every connected host.
- **Sidebar-aligned picker with filters**: sessions are listed by workspace title, with project, device label, status, recent activity, and message preview. Search instantly or open **Filter & display** to filter by device, project, or status, group by project or device, sort by activity or title, and toggle subagents, previews, and timestamps.
- **Resizable layout**: drag the divider between conversations to adjust widths, or double-click / double-tap it (`Ctrl+Shift+0` / `Cmd+Shift+0`) to reset to 50/50.
- **Symmetrical controls**: each panel provides quick actions to change conversation, jump to its workspace, maximize, or clear. A centered swap button (`Ctrl+Shift+X` / `Cmd+Shift+X`) exchanges both sides.
- **Adaptive on mobile and tablet**: side-by-side on desktop and landscape tablets; two top tabs on phones.
- **Native workspace split on desktop**: on desktop and web, **Open a conversation beside…** (`Ctrl+Shift+O` / `Cmd+Shift+O`) opens a resizable Paseo split pane inside the current workspace. On phones and touch tablets, it opens Split view with the current conversation on the left and the picker on the right.

## Setup and requirements

- Requires **Paseo 0.21.5 or newer** on both the daemon and client apps.
- Supported on desktop (Windows, macOS, Linux), web, iOS, and Android.
- Available in English and French (follows the Paseo app language setting).
- Keyboard shortcuts can be customized in **Settings → Shortcuts**.

## Data, privacy, and limits

- Client-only plugin with no daemon subprocess, shell execution, or external network requests.
- Stores only the last opened conversation IDs, host IDs, split ratio, and picker display preferences in per-device Paseo settings (`scope: "device"`).
- The Tasks / Subagents row above the composer is not shown inside conversations embedded via `AgentChat`.
