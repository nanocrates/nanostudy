<script lang="ts">
    let { marks } = $props();
 </script>

<div class="mark-display">
    {#if marks === 1}
        [1 mark]
    {:else}
        [{marks} marks]
    {/if}
</div>

<style>
.mark-display {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--nano-fg-muted-color);
    padding-bottom: 0.125rem;
}
</style>
