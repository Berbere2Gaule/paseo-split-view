# Split view

A lightweight, client-only split view to follow and chat with two Paseo conversations at once — across workspaces and connected devices (local computer, remote VPS, and other Paseo daemons) on desktop, tablet, and mobile.

No complex panel managers, no daemon process, no setup: just two native chats side by side or stacked, ready to use right from the sidebar.

## How it works

The plugin adds a dedicated **Split view** screen at the top of the sidebar and a header menu on each workspace:

- **Cross-workspace and multi-device**: pair any two live conversations across every connected host, with clear offline and unavailable states.
- **Side-by-side or stacked layout**: drag the divider to resize, double-click / double-tap (`Ctrl+Shift+0` / `Cmd+Shift+0`) to reset to 50/50, or toggle between **side-by-side** and **stacked top & bottom** (`Ctrl+Shift+L` / `Cmd+Shift+L`). On phones, switch freely between two top tabs and a stacked split.
- **Read-only per conversation**: the eye button in a conversation header hides its composer, to give all the height to a running agent you are only watching. Press it again to bring the composer back.
- **Sidebar-aligned picker with filters**: sessions are listed by workspace title, with project, device label, status, recent activity, and message preview. Search instantly or open **Filter & display** to filter by device, project, or status, group by project or device, sort by activity or title, and toggle subagents, previews, and timestamps.
- **Clear controls**: each header acts on its own conversation only — press the title to change conversation, then read-only, maximize, open in its workspace, and remove. The controls for the split as a whole sit on the divider: swap the two sides (`Ctrl+Shift+X` / `Cmd+Shift+X`) and change the layout. Everything that names a side says left / right, or top / bottom when stacked.
- **Native workspace split on desktop**: on desktop and web, **Open a conversation beside…** (`Ctrl+Shift+O` / `Cmd+Shift+O`) opens a resizable Paseo split pane inside the current workspace (with the same read-only toggle). On phones and touch tablets, it opens Split view with the current conversation on the first side and the picker on the second.

## Setup and requirements

- Requires **Paseo 0.21.5 or newer** on both the daemon and client apps.
- Supported on desktop (Windows, macOS, Linux), web, iOS, and Android.
- Available in English and French (follows the Paseo app language setting).
- Keyboard shortcuts can be customized in **Settings → Shortcuts**.

## Data, privacy, and limits

- Client-only plugin with no daemon subprocess, shell execution, or external network requests.
- Stores only the last opened conversation IDs, host IDs, split ratio, orientation, composer modes, and picker display preferences in per-device Paseo settings (`scope: "device"`).
- The Tasks / Subagents row above the composer is not shown inside conversations embedded via `AgentChat`.
