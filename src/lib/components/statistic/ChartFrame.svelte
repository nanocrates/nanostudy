<script lang="ts">
    import type { Snippet } from 'svelte';
    import ChartLegend from './ChartLegend.svelte';
    import ChartTooltip from './ChartTooltip.svelte';
    import type { LegendItem, TooltipState } from './types';

    let {
        title,
        tooltip = undefined,
        legend = [],
        onmouseleave,
        children
    }: {
        title?: string;
        tooltip?: TooltipState;
        legend?: LegendItem[];
        onmouseleave?: () => void;
        children: Snippet;
    } = $props();
</script>

<figure class="chart-frame" {onmouseleave}>
    {#if title}
        <figcaption>{title}</figcaption>
    {/if}
    {@render children()}
    {#if legend.length}
        <ChartLegend items={legend} />
    {/if}
</figure>

<ChartTooltip {tooltip} />

<style>
    .chart-frame {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        margin: 0 8px;
        vertical-align: top;
        font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
        color: #111827;
    }
    figcaption {
        font-size: 13px;
        font-weight: 600;
        color: #374151;
    }
</style>
