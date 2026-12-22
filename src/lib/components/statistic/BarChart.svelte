<script lang="ts">
    import ChartAxis from './ChartAxis.svelte';
    import ChartFrame from './ChartFrame.svelte';
    import { niceTicks } from './scales';
    import { createTooltip } from './tooltip.svelte';
    import type { LabelledValue, LegendItem } from './types';

    type LinePoint = { label: string; value: number | null };

    let {
        bars,
        line = [],
        title,
        legend = [],
        colour = 'var(--nano-bg-positive-color)',
        barLabel,
        lineColour = 'var(--nano-fg-negative-color)',
        lineLabel,
        lineMax,
        width = 250,
        height = 250,
        formatTooltip = (b: LabelledValue) => `${b.label}: ${b.value}`,
        formatLineTooltip = (p: LinePoint) => `${p.label}: ${p.value}`
    }: {
        bars: LabelledValue[];
        line?: LinePoint[];
        title?: string;
        legend?: LegendItem[];
        colour?: string;
        barLabel?: string;
        lineColour?: string;
        lineLabel?: string;
        lineMax?: number;
        width?: number;
        height?: number;
        formatTooltip?: (bar: LabelledValue) => string;
        formatLineTooltip?: (point: LinePoint) => string;
    } = $props();

    const tooltip = createTooltip();

    const chart = $derived.by(() => {
        const max = Math.max(...bars.map((b) => b.value), 1);
        const lineValues = line.map((p) => p.value).filter((v): v is number => v !== null);
        const hasLine = line.length > 0;
        const resolvedLineMax = lineMax ?? Math.max(...lineValues, 1);
        const count = Math.max(line.length, 1);

        const dots = line.flatMap((p, i) => {
            if (p.value === null) return [];
            const x = ((i + 0.5) / count) * 100;
            const y = (p.value / resolvedLineMax) * 100;
            return [{ ...p, x, y }];
        });

        const path = dots
            .map((d, i) => `${i === 0 ? 'M' : 'L'} ${d.x} ${100 - d.y}`)
            .join(' ');

        return {
            items: bars.map((b) => ({ ...b, pct: (b.value / max) * 100 })),
            yTicks: niceTicks(max, 2),
            yRightTicks: hasLine ? niceTicks(resolvedLineMax, 2) : [],
            xTicks: bars.map((b) => b.label.slice(0, 2)),
            hasLine,
            dots,
            path
        };
    });
</script>

<ChartFrame {title} {legend} tooltip={tooltip.current} onmouseleave={tooltip.hide}>
    <div class="bar-chart" style="width: {width}px; height: {height}px;" role="img">
    {#if barLabel}
        <span class="axis-label" style="color: {colour};">{barLabel}</span>
    {/if}
    <ChartAxis orientation="y" ticks={chart.yTicks} />
        <div class="plot">
            <div class="bars">
                {#each chart.items as item}
                    <div
                        class="bar-col"
                        onmouseenter={(e) => tooltip.show(e, formatTooltip(item))}
                        role="presentation"
                    >
                        <div class="bar-fill" style="height: {item.pct}%; background: {colour};"></div>
                    </div>
                {/each}
                {#if chart.hasLine}
                    <svg class="line-layer" viewBox="0 0 100 100" preserveAspectRatio="none">
                        <path
                            d={chart.path}
                            fill="none"
                            stroke={lineColour}
                            stroke-width="2"
                            vector-effect="non-scaling-stroke"
                        />
                    </svg>
                    {#each chart.dots as dot}
                        <div
                            class="line-dot"
                            style="left: {dot.x}%; bottom: {dot.y}%; background: {lineColour};"
                            onmouseenter={(e) => tooltip.show(e, formatLineTooltip(dot))}
                            role="presentation"
                        ></div>
                    {/each}
                {/if}
            </div>
            <ChartAxis orientation="x" ticks={chart.xTicks} />
        </div>
        {#if chart.hasLine}
            <ChartAxis orientation="y" ticks={chart.yRightTicks} />
            {#if lineLabel}
                <span class="axis-label right" style="color: {lineColour};">{lineLabel}</span>
            {/if}
        {/if}
    </div>
</ChartFrame>

<style>
    .bar-chart {
        display: flex;
        gap: 8px;
    }
    .plot {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-width: 0;
    }
    .bars {
        position: relative;
        flex: 1;
        display: flex;
        align-items: flex-end;
        gap: 4px;
        border-left: 1px solid #e5e7eb;
        border-bottom: 1px solid #e5e7eb;
        padding: 0 4px;
    }
    .bar-col {
        flex: 1;
        height: 100%;
        display: flex;
        align-items: flex-end;
    }
    .bar-fill {
        width: 100%;
        border-radius: 3px 3px 0 0;
        transition: opacity 0.15s ease;
    }
    .bar-col:hover .bar-fill {
        opacity: 0.8;
    }
    .line-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
    }
    .line-dot {
        position: absolute;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        border: 2px solid #fff;
        transform: translate(-50%, 50%);
        cursor: pointer;
    }
    .line-dot:hover {
        transform: translate(-50%, 50%) scale(1.25);
    }

    .axis-label {
        writing-mode: vertical-rl;
        transform: rotate(180deg);
        align-self: center;
        padding-bottom: 22px;
        font-size: 11px;
        font-weight: 500;
        white-space: nowrap;
    }

    .axis-label.right {
        transform: none;
    }
</style>
