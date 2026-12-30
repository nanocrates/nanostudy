export type TooltipState = { text: string; x: number; y: number } | null;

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
