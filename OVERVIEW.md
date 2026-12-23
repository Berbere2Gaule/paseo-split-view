# Split view

A lightweight, client-only split view to follow and chat with two Paseo conversations at once — across workspaces and connected devices (local computer, remote VPS, and other Paseo daemons) on desktop, tablet, and mobile.

No complex panel managers, no daemon process, no setup: just two native chats side by side or stacked, ready to use right from the sidebar.

## How it works

The plugin adds a dedicated **Split view** screen at the top of the sidebar and a header menu on each workspace:

- **Cross-workspace and multi-device**: pair any two live conversations across every connected host, with clear offline and unavailable states.
- **Compare with… & explicit placement**: use **Compare with…** from the workspace header menu or the Command Center to anchor the current conversation and immediately pick a second one — cancelling restores your previous pair untouched. You can also send a conversation directly to the left, right, top, or bottom from the header menu (all actions can be bound in **Settings → Shortcuts**).
- **Linked conversations (parent ↔ subagents)**: whenever a conversation has a parent agent, child subagents, or active background processes, a compact badge appears in its header. Tap it to see live subagent status and open any subagent or parent directly in the opposite half of the split in one tap.
- **Side-by-side or stacked layout**: drag the divider to resize (independent ratios are saved for side-by-side and stacked layouts, with adaptive minimum pane width on portrait tablets), double-click / double-tap (`Ctrl+Shift+0` / `Cmd+Shift+0`) to reset to 50/50, or toggle between **side-by-side** and **stacked top & bottom** (`Ctrl+Shift+L` / `Cmd+Shift+L`). On phones, switch freely between two top tabs and a stacked split.
- **Active pane focus & quick undo**: a subtle accent line highlights the active conversation header (`Ctrl+Shift+O` / `Cmd+Shift+O` to jump to the other pane, `Ctrl+Shift+M` / `Cmd+Shift+M` to maximize or restore the active pane). Closing, replacing, or reopening a pair surfaces a discreet 6-second **Undo** pill (also available as a bindable action) to revert accidental changes in one tap.
- **Watch mode per conversation**: the eye button in a conversation header (`Ctrl+Shift+1` / `Ctrl+Shift+2`) hides its composer while keeping permission prompts and questions interactive — ideal for following a running agent without accidentally clearing attention alerts. Hidden panes (when maximized or on the inactive phone tab) also preserve unread attention alerts and drafts.
- **Second opinion, forward last reply & send to both**: from a conversation's **⋯** menu, choose **Second opinion…** to spin up a fresh agent in the same workspace (with your choice of provider and model) pre-filled with the latest reply and open it right beside the original. You can also preview and edit the agent's latest reply with one-tap quick prefixes (*Critique*, *Summarize*, *Continue*), then insert it into the other pane's draft, send it queued across hosts without interrupting a running turn, or copy it, or use **Send a message to both…** (`Ctrl+Shift+Y` / `Cmd+Shift+Y`) to queue the same prompt to both open conversations in parallel — even across different devices.
- **Works seamlessly with Sidebar+**: when the **Sidebar+** plugin is installed, right-click or long-press any session in Sidebar+ to compare or send it directly to a side of the split; Split view headers and picker automatically adopt your Sidebar+ host icons and colors, and Sidebar+ highlights the sessions currently shown in Split view.
- **Pinned & recent pairs**: pin up to 3 recurring pairs from the **⋯** menu or from any pair row, and jump back to your pinned or recent pairs at any time from the empty view, the picker's bookmark button, or the **⋯** menu without closing your open chats.
- **Readable picker with filters, pinned projects & fast creation**: lists sessions with project icons, device label, status, and timestamps, automatically leading with the agent title for subagents and shared workspaces. Search instantly, pin favorite projects to keep them at the top, collapse or expand project/device groups individually or all at once, clear active filter and sort chips in one tap, open **Filter & display** (with separate *Clear filters* and *Reset display* controls) to filter by device, project, provider, status, pinned workspaces, or period and sort groups and conversations independently by activity, urgency, or title, or press **+** to start a new conversation by folder/project (compact modal with provider and collapsible model selector, or jump to Paseo's native New workspace screen to browse host folders and bring the newly created session right back into the split via an inline banner).
- **Clear controls**: each header acts on its own conversation only — press the title to switch conversation, then linked conversations (when any), watch mode, maximize (`Ctrl+Shift+M`, with an alert dot on Restore if the hidden pane needs attention), **⋯** menu (grouped cleanly into *This conversation* and *This pair*, with native keyboard shortcut badges on desktop — collapsing directly to **↗** when alone), and **×** to remove. The controls for the split as a whole sit in a unified pill centered on the divider in both orientations: swap the two sides (`Ctrl+Shift+X` / `Cmd+Shift+X`) and toggle the layout.
- **A pane in the workspace on desktop**: on desktop and wide web viewports, **Show another conversation in this workspace…** opens a conversation from any workspace or device as a resizable Paseo pane beside your files and terminals, with persisted watch mode.

## Setup and requirements

- Requires **Paseo 0.21.5 or newer** on both the daemon and client apps (tested with Paseo 0.22+).
- Supported on desktop (Windows, macOS, Linux), web, iOS, and Android.
- Available in English, French, Spanish, Brazilian Portuguese, Simplified Chinese, Japanese, Korean, and Russian (follows the Paseo app language setting).
- Keyboard shortcuts can be customized in **Settings → Shortcuts**.

## Data, privacy, and limits

- Client-only plugin with no daemon subprocess, shell execution, or external network requests.
- Stores only the last opened conversation IDs, pinned and recent pairs, host IDs, split ratios, orientation, watch modes, and picker display preferences (including pinned projects and collapsed groups) in per-device Paseo settings (`scope: "device"`).
- Paseo's internal task checklist row above the composer is not exposed to plugins by `AgentChat`; use **Open in Paseo** when you need full workspace tab controls (tasks, workspace scripts, and terminals).
