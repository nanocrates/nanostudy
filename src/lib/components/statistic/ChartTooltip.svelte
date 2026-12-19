<script lang="ts">
    import type { TooltipState } from './types';

    let { tooltip }: { tooltip: TooltipState } = $props();
</script>

{#if tooltip}
    <div class="tooltip" style="left: {tooltip.x}px; top: {tooltip.y}px;">{tooltip.text}</div>
{/if}

<style>
    .tooltip {
        position: fixed;
        transform: translate(-50%, -100%);
        background: #111827;
        color: #fff;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
        font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
        white-space: nowrap;
        pointer-events: none;
        z-index: 1000;
    }
</style>
