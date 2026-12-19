<script lang="ts">
    let {
        orientation,
        ticks
    }: {
        orientation: 'x' | 'y';
        ticks: (string | number)[];
    } = $props();
</script>

<div class="axis {orientation}">
    {#each ticks as tick}
        <span>{tick}</span>
    {/each}
</div>

<style>
    .axis {
        display: flex;
        font-size: 11px;
        color: #6b7280;
    }
    .y {
        flex-direction: column;
        justify-content: space-between;
        padding-bottom: 22px;
        text-align: right;
        min-width: 24px;
    }
    .x {
        gap: 4px;
        padding: 4px 4px 0;
        height: 18px;
    }
    .x span {
        flex: 1;
        font-size: 10px;
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
