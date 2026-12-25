# Split view

A lightweight, client-only split view to follow and chat with two Paseo conversations at once — across workspaces and connected hosts (local computer, remote VPS, and other Paseo daemons) on desktop, tablet, and mobile.

No complex panel managers, no daemon process, no setup: just two native chats side by side or stacked, ready to use right from the sidebar.

## How it works

The plugin adds a dedicated **Split view** screen at the top of the sidebar and a quick header button on each workspace:

- **Cross-workspace and multi-host**: pair any two live conversations across every connected host, with clear offline and unavailable states.
- **Open with another… & direct placement**: use **Open with another…** from the workspace header button (one tap on mobile, compact menu on desktop) or Command Center to anchor the current conversation and immediately pick a second one — cancelling restores your previous pair untouched. Explicit left, right, top, and bottom placement actions can also be bound in **Settings → Shortcuts**.
- **Linked conversations (parent ↔ subagents)**: whenever a conversation has a parent agent, child subagents, or active background processes, a compact badge appears in its header. Tap it to see live subagent status and open any subagent or parent directly in the opposite pane in one tap.
- **Side-by-side or stacked layout**: drag the divider to resize (independent ratios are saved for side-by-side and stacked layouts, with adaptive minimum pane width on portrait tablets), double-click / double-tap (`Ctrl+Shift+0` / `Cmd+Shift+0`) to reset to 50/50, or toggle between **side-by-side** and **stacked top & bottom** (`Ctrl+Shift+L` / `Cmd+Shift+L`). On phones, switch freely between two top tabs and a stacked split.
- **Active pane focus & quick undo**: a subtle accent line highlights the active conversation header (`Ctrl+Shift+O` / `Cmd+Shift+O` to jump to the other pane, `Ctrl+Shift+M` / `Cmd+Shift+M` to maximize or restore the active pane). Closing, replacing, or reopening a pair surfaces a brief inline **Undo** bar (also available as a bindable action) to revert accidental changes in one tap without covering the composer.
- **Read-only mode per conversation**: the eye button in a conversation header (`Ctrl+Shift+1` / `Ctrl+Shift+2`) hides its composer while keeping permission prompts and questions interactive — ideal for following a running agent without accidentally clearing attention alerts. Hidden panes (when maximized or on the inactive phone tab) also preserve unread alerts and drafts.
- **Second opinion, forward last reply & send to both**: from a conversation's **⋯** menu, choose **Ask for a second opinion…** to start a fresh agent in the same workspace (picking provider and model, with a clear note if it will replace the opposite conversation) pre-filled with the latest reply. You can also preview and edit the agent's latest reply with one-tap quick prefixes (*Critique*, *Summarize*, *Continue*), insert it into the other pane's composer, send it across hosts without interrupting a running turn, or copy it — or use **Send a message to both…** (`Ctrl+Shift+Y` / `Cmd+Shift+Y`) to send the same prompt to both open conversations in parallel.
- **Works seamlessly with Sidebar+**: when the **Sidebar+** plugin is installed, right-click or long-press any workspace in Sidebar+ to open it with another or send it directly to a pane of the split; Split view headers and picker automatically adopt your Sidebar+ host icons and colors, and Sidebar+ marks workspaces currently shown in Split view.
- **Pinned & recent pairs**: pin up to 3 recurring pairs from the **⋯** menu or from any pair row, and jump back to your saved pairs at any time from the empty view (capped inline with a *Show all* shortcut), the picker's bookmark button, or the **⋯** menu without closing open conversations.
- **Clean picker with separate Filters and Sort & display**: lists conversations with project icons, host label, theme-aligned status dots (*Needs input*, *Failed*, *Ready to review*, *Working*), and timestamps, automatically leading with the agent title for subagents and shared workspaces. Search instantly, switch hosts with one-tap tabs, pin favorite projects to keep them at the top, collapse or expand groups individually or all at once (collapsed groups surface their most urgent status dot), clear active filter chips in one tap, open **Filters** (status, period, collapsible project list, multi-provider, pinned workspaces) or **Sort & display** (sort by recent activity, urgency, or title; group by project or host; toggle subagents, subtitles, and timestamps), or press **+** to start a new conversation by folder/project (or jump to Paseo's native New workspace screen and bring the newly created conversation right back via an inline banner).
- **Clear controls**: each header acts on its own conversation only — press the title to switch conversation, then linked conversations (when any), read-only mode, maximize (`Ctrl+Shift+M`, with an alert dot on Restore if the hidden pane needs you), **⋯** menu (grouped into *This conversation* and *This pair*, with native keyboard shortcut badges on desktop — collapsing directly to **↗** when alone), and **×** to remove. The controls for the split as a whole sit in a unified pill centered on the divider in both orientations: swap panes (`Ctrl+Shift+X` / `Cmd+Shift+X`) and toggle the layout.
- **An extra pane in the workspace on desktop**: on desktop and wide web viewports, **Add a conversation in this workspace…** opens a conversation from any workspace or host as a resizable Paseo pane beside your files and terminals, with persisted read-only mode.

## Setup and requirements

- Requires **Paseo 0.22.2 or newer** on both the daemon and client apps.
- Supported on desktop (Windows, macOS, Linux), web, iOS, and Android.
- Available in English, French, Spanish, Brazilian Portuguese, Simplified Chinese, Japanese, Korean, and Russian (follows the Paseo app language setting).
- Keyboard shortcuts can be customized in **Settings → Shortcuts**.

## Data, privacy, and limits

- Client-only plugin with no daemon subprocess, shell execution, or external network requests.
- Stores only the last opened conversation IDs, pinned and recent pairs, host IDs, split ratios, orientation, read-only states, and picker display preferences (including pinned projects and collapsed groups) in per-device Paseo settings (`scope: "device"`).
- Paseo's internal task checklist row above the composer is not exposed to plugins by `AgentChat`; use **Open in its workspace** when you need full workspace tab controls (tasks, workspace scripts, and terminals).
