# Split view — User guide

> [Version française](guide.fr.md) · [Back to README](../README.md)

A quick reference to get the most out of **Split view** in Paseo.

## 1. Start in 30 seconds

1. **Open Split view**: click **Split view** at the top of the sidebar (or press `Ctrl+Shift+S` / `Cmd+Shift+S`), or click the **Split view** icon in any workspace header and choose **Open with another…**. From a conversation, you can also type `/split` in the message field.
2. **Pick two conversations**: choose the first conversation, then the second — across any workspace or connected host. Use the search bar, host tabs, **Filters** (status, period, project, provider, labels), or **Sort & display** to narrow the list. Search also finds workspace labels.
   - To start a new one, press **+**. In a git project, choose between **Project directory** (default) and **New worktree**, which starts from the default branch. To pick the branch, use **Create a new workspace in Paseo…**.
3. **Adjust the layout**:
   - Drag the separator to resize; double-click or double-tap it (`Ctrl+Shift+0` / `Cmd+Shift+0`) to reset to **50/50**.
   - Use the centered pill on the separator to **swap panes** (`Ctrl+Shift+X` / `Cmd+Shift+X`) or switch **side-by-side ↔ stacked** (`Ctrl+Shift+L` / `Cmd+Shift+L`).
   - The separator follows your mouse or finger, and clicking in a pane makes it the active one.
   - Tap a conversation's title to switch it, or press **×** to remove it. An inline **Undo** bar appears briefly if you change your mind.

## 2. Common workflows

- **Follow an agent safely (Read-only)**: press the **eye** button (`Ctrl+Shift+1` / `Ctrl+Shift+2`) to hide a conversation's composer while keeping permission prompts and questions interactive.
- **Ask for a second opinion (or fork full history)**: open a conversation's **⋯** menu → **Ask for a second opinion…**. Choose between **Last reply** and **Whole conversation** (attaches the full history to the new agent), pick provider and model, and press `Ctrl+Enter` / `Cmd+Enter` to create and open it in the opposite pane.
- **Switch provider without leaving Split view**: open a conversation's **⋯** menu → **Switch provider…** to move an idle conversation to another provider or model (Paseo carries a summary on the next message).
- **Send a reply across panes or broadcast to both**:
  - From **⋯** → **Send last reply…** to preview, add a quick prefix (*Critique*, *Summarize*, *Continue*), insert into the other pane's composer, send directly (even across hosts), or copy.
  - From **⋯** → **Send a message to both…** (`Ctrl+Shift+Y` / `Cmd+Shift+Y`) to send one prompt to both open conversations in parallel.
- **Inspect subagents side by side**: when a conversation has a parent agent, Paseo subagents, internal provider subagents, or background tasks, tap the compact badge in its header to open linked Paseo conversations in the opposite pane or preview a provider subagent's latest output.
- **Keep recurring pairs handy**: pin up to **3 pairs** from the **⋯** menu or any pair row. Reopen pinned or recent pairs from the empty screen, the picker's bookmark button, or **⋯ → Saved pairs…**.
- **Add a conversation inside a workspace (desktop)**: from any workspace header button → **Add a conversation in this workspace…** to open a second conversation as a resizable Paseo pane beside your files and terminals.

## 3. Keyboard shortcuts

All shortcuts work while **Split view** is open (except *Open* and *Open with another…*, which work everywhere) and can be customized in **Settings → Shortcuts**.

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Open Split view | `Ctrl+Shift+S` | `Cmd+Shift+S` |
| Swap panes | `Ctrl+Shift+X` | `Cmd+Shift+X` |
| Switch side-by-side / stacked | `Ctrl+Shift+L` | `Cmd+Shift+L` |
| Reset split to 50/50 | `Ctrl+Shift+0` | `Cmd+Shift+0` |
| Switch active pane | `Ctrl+Shift+O` | `Cmd+Shift+O` |
| Maximize / restore active pane | `Ctrl+Shift+M` | `Cmd+Shift+M` |
| Toggle read-only (left / top) | `Ctrl+Shift+1` | `Cmd+Shift+1` |
| Toggle read-only (right / bottom) | `Ctrl+Shift+2` | `Cmd+Shift+2` |
| Send a message to both | `Ctrl+Shift+Y` | `Cmd+Shift+Y` |

*Extra bindable actions (no default shortcut)*: direct placement (*left*, *right*, *top*, *bottom*), pick left/right conversation, and *Undo*.

## 4. With Sidebar+

When [Sidebar+](https://github.com/Berbere2Gaule/paseo-sidebar-plus) is installed alongside Split view:

- **Direct send & second opinion from the sidebar**: right-click or long-press any workspace in Sidebar+ to open it with another, ask for a second opinion in Split view, or send it directly to the left, right, top, or bottom pane.
- **Shared host icons and colors**: Split view headers and the conversation picker automatically adopt the host icons and colors you configured in Sidebar+.
- **Open indicators**: while Split view is active, Sidebar+ subtly marks the workspaces currently shown in the two panes.

## 5. With Easy Browser

With [Easy Browser](https://github.com/Berbere2Gaule/paseo-easy-browser) **0.3.0 or newer** running on the same host, you can keep a local site next to a conversation:

1. Open a conversation on one side.
2. On the other side, choose **Local servers** at the top of the picker, then your site.

- **Workspace**: the list is for the workspace of the conversation beside it. If you then change that conversation, the site stays on its own workspace. To move to the new one, press the site's title and choose **Local servers** again.
- **Closing**: press **×** to bring back what was there, or press the title to pick a conversation. Only one site can be open at a time, and it is never saved in your pairs.
- **Phone**: the site and the conversation are in the two top tabs, not stacked.
- **Not in the picker?** Check that a conversation is open on the other side and that Easy Browser is running on its host.

## 6. Mobile, tablet & limits

- **Phones**: switch freely between **two top tabs** and a **stacked split**; the workspace header button opens **Open with another…** in one tap.
- **Portrait tablets**: the first launch automatically defaults to stacked mode for wider reading, and side-by-side mode relaxes minimum pane width so dragging stays smooth.
- **Touch in a browser**: when you use Paseo in a browser on a touch screen, tapping a local site does not mark its pane as the active one. The site itself responds normally.
- **Privacy & storage**: 100% client-only (no daemon subprocess, no shell execution, no external network calls). Only layout state, saved pairs, and picker preferences are stored locally per device (`scope: "device"`).
- **Workspace tasks & terminals**: Paseo's built-in task checklist above the composer is not exposed to plugins by `AgentChat`; use **⋯ → Open in its workspace** whenever you need full workspace controls.
