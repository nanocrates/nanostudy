<script lang="ts">
    import ChartFrame from './ChartFrame.svelte';
    import { buildCalendarWeeks } from './scales';
    import { createTooltip } from './tooltip.svelte';
    import type { DayEntry } from './types';

    let {
        days,
        title,
        color = '#216e39',
        max,
        formatTooltip = (d: DayEntry) => `${d.date}: ${d.value}`,
        onSelect = () => { /* Empty */ }
    }: {
        days: DayEntry[];
        title?: string;
        color?: string;
        max?: number;
        formatTooltip?: (day: DayEntry) => string;
        onSelect?: (day: DayEntry) => void;
    } = $props();

    const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],

     tooltip = createTooltip(),
     chart = $derived(buildCalendarWeeks(days, max));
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
                        {#if cell}
                            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                            <div
                                class="cell"
                                class:clickable={!!onSelect}
                                onmouseenter={(e) => tooltip.show(e, formatTooltip(cell))}
                                onclick={() => onSelect?.(cell)}
                                role={onSelect ? 'button' : 'presentation'}
                                tabindex={onSelect ? 0 : undefined}
                                onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect?.(cell)}
                            >
                                {#if cell.value > 0}
                                    <span
                                        class="fill"
                                        style:background-color={color || '#216e39'}
                                        style:opacity={cell.colour}
                                    ></span>
                                {/if}
                            </div>
                        {:else}
                            <div class="spacer"></div>
                        {/if}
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
    .spacer {
        width: 14px;
        height: 14px;
    }
    .cell {
        position: relative;
        overflow: hidden;
        width: 14px;
        height: 14px;
        border-radius: 3px;
        background-color: #ebedf0;
        outline: 1px solid rgba(27, 31, 35, 0.06);
        outline-offset: -1px;
    }
    .fill {
        display: block;
        width: 100%;
        height: 100%;
        pointer-events: none;
    }
    .cell:hover {
        outline: 1px solid rgba(27, 31, 35, 0.35);
    }
</style>

