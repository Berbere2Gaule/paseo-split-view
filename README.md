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
  <img src="docs/demo.gif" alt="Split view in Paseo: side-by-side across hosts, swap and stacked layout, second opinion, and cross-host picker with Sidebar+" width="100%" />
</p>

<p align="center">
  <a href="assets/screenshot-en.png">Screenshot (EN)</a> ·
  <a href="assets/screenshot-fr.png">Capture (FR)</a>
</p>

## Features

- **Cross-workspace & multi-device**: open any two live conversations across local computers, remote VPS instances, and other connected Paseo daemons, with clear offline and unavailable states.
- **Compare with… & explicit placement**: anchor the current conversation from the workspace header menu or Command Center and pick a second one (cancelling restores your previous pair untouched), or send directly to the left, right, top, or bottom (all actions can be bound in **Settings → Shortcuts**).
- **Linked conversations (parent ↔ subagents)**: compact header badge surfacing active subagents, parent links, and background processes, with one-tap opening in the opposite pane.
- **Side-by-side or stacked**: drag the divider to resize (independent ratios saved per orientation, adaptive minimum width on portrait tablets), double-click/double-tap (`Ctrl+Shift+0` / `Cmd+Shift+0`) for 50/50, or use the centered divider pill to swap both sides (`Ctrl+Shift+X` / `Cmd+Shift+X`) and toggle side-by-side ↔ stacked (`Ctrl+Shift+L` / `Cmd+Shift+L`). On phones, switch freely between tabs and stacked split.
- **Active pane focus & quick undo**: subtle top accent bar on the active conversation (`Ctrl+Shift+O` / `Cmd+Shift+O` to switch pane focus, `Ctrl+Shift+M` / `Cmd+Shift+M` to maximize/restore the active pane), plus a discreet 6-second **Undo** pill after closing, replacing, or reopening a pair.
- **Watch mode per conversation**: hide a conversation's composer (`Ctrl+Shift+1` / `Ctrl+Shift+2`) while keeping permission prompts interactive and preserving unread attention alerts and drafts.
- **Second opinion & forward last reply**: from a conversation's **⋯** menu, launch **Second opinion…** to start a new agent in the same workspace (picking provider and model) pre-filled with the latest reply and open it right beside the original, or forward/edit the latest reply with quick prefixes (*Critique*, *Summarize*, *Continue*) into the other pane's draft, send it queued across hosts, or copy it. Use **Send a message to both…** (`Ctrl+Shift+Y` / `Cmd+Shift+Y`) to queue one prompt to both open conversations in parallel.
- **Seamless integration with Sidebar+**: pairs naturally with [Sidebar+](https://github.com/Berbere2Gaule/paseo-sidebar-plus) — right-click or long-press any session in Sidebar+ to compare or send it to a side of the split, Split view headers and picker automatically adopt your Sidebar+ host icons and colors, and Sidebar+ marks the sessions currently open in Split view.
- **Pinned & recent pairs**: pin up to 3 recurring pairs and switch to any pinned or recent pair from the empty view, the picker bookmark button, or the **⋯** menu without closing open chats.
- **Sidebar-aligned picker with filters, pinned projects & fast creation**: instant search, collapsible project/device groups with one-tap **Collapse/Expand all** and **pinned projects** that stay at the top, active removable filter and sort chips, **Filter & display** modal (device, project, provider, status, pinned workspaces, period; group by project or device; independent group and conversation sorting by activity, urgency, or A–Z), and **+** to create a new conversation by project folder with provider and collapsible model selection (or jump to Paseo's native New workspace screen and bring the newly created session right back into the split via an inline banner).
- **A pane in the workspace on desktop**: **Show another conversation in this workspace…** opens a conversation from any workspace or device as a resizable Paseo pane, beside your files and terminals.
- **100% client-only & multilingual**: zero daemon subprocess, zero shell execution, zero external network calls. Automatically follows Paseo's language setting (EN, FR, ES, PT-BR, ZH-CN, JA, KO, RU).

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

## License

[MIT](LICENSE)
