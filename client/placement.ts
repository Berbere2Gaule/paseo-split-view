import type { Placement } from "./store";

/** Everything that names a placement, kept together so menus, actions and shortcuts agree. */
export const PLACEMENT_UI = {
  left: {
    icon: "PanelLeft",
    menu: "menu.sendLeft",
    action: "actions.sendLeft",
    // Not Mod+Shift+Arrow: Paseo uses it for pane focus (macOS) and text fields use it to select.
    combo: "Mod+Alt+ArrowLeft",
  },
  right: {
    icon: "PanelRight",
    menu: "menu.sendRight",
    action: "actions.sendRight",
    combo: "Mod+Alt+ArrowRight",
  },
  top: {
    icon: "PanelTop",
    menu: "menu.sendTop",
    action: "actions.sendTop",
    combo: "Mod+Alt+ArrowUp",
  },
  bottom: {
    icon: "PanelBottom",
    menu: "menu.sendBottom",
    action: "actions.sendBottom",
    combo: "Mod+Alt+ArrowDown",
  },
} as const satisfies Record<Placement, { icon: string; menu: string; action: string; combo: string }>;
