<script lang="ts">
    import ChartFrame from './ChartFrame.svelte';
    import { buildCalendarWeeks } from './scales';
    import { createTooltip } from './tooltip.svelte';
    import type { DayEntry } from './types';

    let {
        days,
        title,
        scale = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
        formatTooltip = (d: DayEntry) => `${d.date}: ${d.value}`,
        onSelect
    }: {
        days: DayEntry[];
        title?: string;
        scale?: string[];
        formatTooltip?: (day: DayEntry) => string;
    } = $props();

    const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const tooltip = createTooltip();
    const chart = $derived(buildCalendarWeeks(days, scale));
</script>

<ChartFrame {title} tooltip={tooltip.current} onmouseleave={tooltip.hide}>
    <div class="heatmap" role="img">
        <div class="months">
            {#each chart.months as month}
                <span>{month}</span>
            {/each}
        </div>
        <div class="days">
            {#each DAY_LABELS as label}
                <span>{label}</span>
            {/each}
        </div>
        <div class="grid">
            {#each chart.weeks as week}
                <div class="week">
                    {#each week as cell}
                        <div
                            class="cell"
                            class:clickable={!!onSelect}
                            style="background: {cell.colour};"
                            onmouseenter={(e) => tooltip.show(e, formatTooltip(cell))}
                            onclick={() => onSelect?.(cell)}
                            role={onSelect ? 'button' : 'presentation'}
                            tabindex={onSelect ? 0 : undefined}
                            onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect?.(cell)}
                        ></div>
                    {/each}
                </div>
            {/each}
        </div>
    </div>
</ChartFrame>

<style>
    .heatmap {
        display: inline-grid;
        grid-template-columns: auto 1fr;
        grid-template-rows: auto 1fr;
        gap: 6px 8px;
        font-size: 11px;
        color: #57606a;
    }
    .months {
        grid-column: 2;
        display: flex;
        gap: 4px;
    }
    .months span {
        width: 14px;
        white-space: nowrap;
    }
    .days {
        grid-column: 1;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .days span {
        height: 14px;
        line-height: 14px;
        text-align: right;
    }
    .grid {
        grid-column: 2;
        display: flex;
        gap: 4px;
    }
    .week {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .cell {
        width: 14px;
        height: 14px;
        border-radius: 3px;
        outline: 1px solid rgba(27, 31, 35, 0.06);
        outline-offset: -1px;
    }
    .cell:hover {
        outline: 1px solid rgba(27, 31, 35, 0.35);
    }
</style>
