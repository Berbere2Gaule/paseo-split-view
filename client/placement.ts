import type { Placement } from "./store";

/** Everything that names a placement, kept together so menus and actions agree. */
export const PLACEMENT_UI = {
  left: {
    icon: "PanelLeft",
    menu: "menu.sendLeft",
    action: "actions.sendLeft",
  },
  right: {
    icon: "PanelRight",
    menu: "menu.sendRight",
    action: "actions.sendRight",
  },
  top: {
    icon: "PanelTop",
    menu: "menu.sendTop",
    action: "actions.sendTop",
  },
  bottom: {
    icon: "PanelBottom",
    menu: "menu.sendBottom",
    action: "actions.sendBottom",
  },
} as const satisfies Record<Placement, { icon: string; menu: string; action: string }>;
