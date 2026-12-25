import type { Placement } from "./store";

/** Everything that names a placement, kept together so actions stay consistent. */
export const PLACEMENT_UI = {
  left: {
    icon: "PanelLeft",
    action: "actions.sendLeft",
  },
  right: {
    icon: "PanelRight",
    action: "actions.sendRight",
  },
  top: {
    icon: "PanelTop",
    action: "actions.sendTop",
  },
  bottom: {
    icon: "PanelBottom",
    action: "actions.sendBottom",
  },
} as const satisfies Record<Placement, { icon: string; action: string }>;
