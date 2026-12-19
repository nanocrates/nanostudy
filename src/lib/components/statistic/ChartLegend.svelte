<script lang="ts">
    import type { LegendItem } from './types';

    let { items }: { items: LegendItem[] } = $props();
</script>

<ul class="legend">
    {#each items as item}
        <li>
            <span class="swatch" style="background: {item.colour};"></span>
            <span>{item.label}</span>
        </li>
    {/each}
</ul>

<style>
    .legend {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px 12px;
        margin: 0;
        padding: 0;
        list-style: none;
        font-size: 12px;
        color: #4b5563;
    }
    li {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }
    .swatch {
        width: 10px;
        height: 10px;
        border-radius: 2px;
    }
</style>
