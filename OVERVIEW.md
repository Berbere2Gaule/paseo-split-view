# Split view

A lightweight, client-only split view to follow and chat with two Paseo conversations at once — across workspaces and connected devices (local computer, remote VPS, and other Paseo daemons) on desktop, tablet, and mobile.

No complex panel managers, no daemon process, no setup: just two native chats side by side or stacked, ready to use right from the sidebar.

## How it works

The plugin adds a dedicated **Split view** screen at the top of the sidebar and a header menu on each workspace:

- **Cross-workspace and multi-device**: pair any two live conversations across every connected host, with clear offline and unavailable states.
- **Compare with… & explicit placement**: use **Compare with…** from the workspace header menu or the Command Center to anchor the current conversation and immediately pick a second one — cancelling restores your previous pair untouched. You can also send a conversation directly to the left, right, top, or bottom from the header menu (all actions can be bound in **Settings → Shortcuts**).
- **Linked conversations (parent ↔ subagents)**: whenever a conversation has a parent agent, child subagents, or active background processes, a compact badge appears in its header. Tap it to see live subagent status and open any subagent or parent directly in the opposite half of the split in one tap.
- **Side-by-side or stacked layout**: drag the divider to resize (ratios are saved separately for side-by-side and stacked layouts), double-click / double-tap (`Ctrl+Shift+0` / `Cmd+Shift+0`) to reset to 50/50, or toggle between **side-by-side** and **stacked top & bottom** (`Ctrl+Shift+L` / `Cmd+Shift+L`). On phones, switch freely between two top tabs and a stacked split.
- **Watch mode per conversation**: the eye button in a conversation header (`Ctrl+Shift+1` / `Ctrl+Shift+2`) hides its composer while keeping permission prompts and questions interactive — ideal for following a running agent without accidentally clearing attention alerts. Hidden panes (when maximized or on the inactive phone tab) also preserve unread attention alerts and drafts.
- **Forward the last reply across panes**: when two conversations are open, open the conversation's **⋯** menu to preview and edit the agent's latest reply, then insert it into the other pane's draft, send it queued across hosts without interrupting a running turn, or copy it.
- **Readable picker with filters, creation & recent pairs**: lists sessions with project icons, device label, status, and timestamps, automatically leading with the agent title for subagents and shared workspaces. Reopen recent pairs in one tap when empty, search instantly, open **Filter & display** (with separate *Clear filters* and *Reset display* controls) to filter by device, project, provider, or status, or press **+** to start a new conversation by folder/project (with provider and model selection, or jump to Paseo's native New workspace screen to browse host folders).
- **Clear controls**: each header acts on its own conversation only — press the title to switch conversation, then linked conversations (when any), watch mode, maximize (`Ctrl+Shift+M`, with an alert dot on Restore if the hidden pane needs attention), **⋯** menu (forward last reply, open in Paseo, or swap when maximized / in phone tabs — collapsing directly to **↗** when alone), and **×** to remove. The controls for the split as a whole sit in a unified pill centered on the divider in both orientations: swap the two sides (`Ctrl+Shift+X` / `Cmd+Shift+X`) and toggle the layout.
- **A pane in the workspace on desktop**: on desktop and wide web viewports, **Show another conversation in this workspace…** opens a conversation from any workspace or device as a resizable Paseo pane beside your files and terminals, with persisted watch mode.

## Setup and requirements

- Requires **Paseo 0.21.5 or newer** on both the daemon and client apps (tested with Paseo 0.22+).
- Supported on desktop (Windows, macOS, Linux), web, iOS, and Android.
- Available in English and French (follows the Paseo app language setting).
- Keyboard shortcuts can be customized in **Settings → Shortcuts**.

## Data, privacy, and limits

- Client-only plugin with no daemon subprocess, shell execution, or external network requests.
- Stores only the last opened conversation IDs, recent pairs, host IDs, split ratios, orientation, watch modes, and picker display preferences in per-device Paseo settings (`scope: "device"`).
- Paseo's internal task checklist row above the composer is not exposed to plugins by `AgentChat`; use **Open in Paseo** when you need full workspace tab controls (tasks, workspace scripts, and terminals).
