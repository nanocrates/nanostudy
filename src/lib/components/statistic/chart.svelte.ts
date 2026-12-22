export type TooltipState = { text: string; x: number; y: number } | null;

export function createTooltip() {
    let state = $state<TooltipState>(null);

    return {
        get current() {
            return state;
        },
        show(e: MouseEvent, text: string) {
            const r = (
                e.currentTarget as HTMLElement | SVGElement
            ).getBoundingClientRect();
            state = { text, x: r.left + r.width / 2, y: r.top - 8 };
        },
        hide() {
            state = null;
        },
    };
}
