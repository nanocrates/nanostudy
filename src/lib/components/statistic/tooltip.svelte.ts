import type { TooltipState } from "./types";

export type TooltipController = ReturnType<typeof createTooltip>;

export function createTooltip() {
    let state = $state<TooltipState>();

    return {
        get current() {
            return state;
        },
        hide() {
            state = undefined;
        },
        show(e: MouseEvent, text: string) {
            const r = (
                e.currentTarget as HTMLElement | SVGElement
            ).getBoundingClientRect();
            state = { text, x: r.left + r.width / 2, y: r.top - 8 };
        },
    };
}
