<script lang="ts">
    import ChartFrame from './ChartFrame.svelte';
    import { createTooltip } from './tooltip.svelte';
    import type { ColouredSegment } from './types';

    let {
        segments,
        title,
        total,
        totalLabel,
        thickness = 14,
        size = 250,
        showLegend = false,
        formatTooltip = (s: ColouredSegment) => `${s.label}: ${s.value}`,
        onSelect = (segment: ColouredSegment) => () => {}
    }: {
        segments: ColouredSegment[];
        title?: string;
        total?: string | number;
        totalLabel?: string;
        thickness?: number;
        size?: number;
        showLegend?: boolean;
        formatTooltip?: (segment: ColouredSegment) => string;
        onSelect?: (segment: ColouredSegment) => void;
    } = $props();

    const tooltip = createTooltip();

    const chart = $derived.by(() => {
        const sum = segments.reduce((acc, s) => acc + s.value, 0);
        const r = 50 - thickness / 2;
        const circumference = 2 * Math.PI * r;
        let accumulated = 0;

        const arcs = segments.map((s) => {
            const length = sum > 0 ? (s.value / sum) * circumference : 0;
            const offset = -accumulated;
            accumulated += length;
            return { ...s, length, offset };
        });

        return { arcs, r, circumference, sum };
    });

    const legend = $derived(showLegend ? segments.map(({ label, colour }) => ({ label, colour })) : []);
</script>

<ChartFrame {title} {legend} tooltip={tooltip.current} onmouseleave={tooltip.hide}>
    <div class="doughnut" style="width: {size}px; height: {size}px;" role="img">
        <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r={chart.r} fill="none" stroke="#f3f4f6" stroke-width={thickness} />
            {#each chart.arcs as arc, i}
                <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                <circle
                    cx="50"
                    cy="50"
                    r={chart.r}
                    fill="none"
                    stroke={arc.colour}
                    stroke-width={thickness}
                    stroke-dasharray="{arc.length} {chart.circumference - arc.length}"
                    stroke-dashoffset={arc.offset}
                    onmouseenter={(e) => tooltip.show(e, formatTooltip(arc))}
                    onclick={() => onSelect?.(segments[i])}
                    role={onSelect ? 'button' : 'presentation'}
                    tabindex={onSelect ? 0 : undefined}
                    onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect?.(segments[i])}
                />
            {/each}
        </svg>
        <div class="centre">
            <strong>{total ?? chart.sum}</strong>
            {#if totalLabel}
                <span>{totalLabel}</span>
            {/if}
        </div>
    </div>
</ChartFrame>

<style>
    .doughnut {
        position: relative;
        display: grid;
        place-items: center;
    }
    svg {
        width: 100%;
        height: 100%;
        transform: rotate(-90deg);
    }
    circle {
        transition: opacity 0.15s ease;
    }
    circle:hover {
        opacity: 0.85;
    }
    .centre {
        position: absolute;
        display: flex;
        flex-direction: column;
        align-items: center;
        pointer-events: none;
        text-align: center;
        padding: 20%;
    }
    strong {
        font-size: 32px;
        line-height: 1.1;
    }
    span {
        font-size: 13px;
        color: #6b7280;
        margin-top: 4px;
    }
</style>
