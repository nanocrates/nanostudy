import type { TooltipState } from "./types";

export type TooltipController = ReturnType<typeof createTooltip>;

export function createTooltip(): {
  readonly current: TooltipState | undefined;
  hide(): void;
  show(e: MouseEvent, text: string): void;
} {
  let state = $state<TooltipState>();

  return {
    get current() {
      return state;
    },
    hide(): void {
      state = undefined;
    },
    show(e: MouseEvent, text: string): void {
      const r = (e.currentTarget as HTMLElement | SVGElement).getBoundingClientRect();
      state = { text, x: r.left + r.width / 2, y: r.top - 8 };
    },
  };
}
