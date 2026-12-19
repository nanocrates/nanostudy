<script lang="ts">
    let { label, content, collapsible, color } = $props();

    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
</script>

{#snippet labelContent()}
    <div class="infobox-label">{label}</div>
{/snippet}
{#snippet contentContent()}
    <div class="infobox-content">
        <MathsRenderer>
            {content}
        </MathsRenderer>
    </div>
{/snippet}
    
{#if label && content}
<div class="infobox-block" style:--color={color}>
    {#if collapsible}
        <details>
            <summary class="infobox-label-summary">
                {#if label}
                    {@render labelContent()}
                {/if}
            </summary>
            {#if content}
                {@render contentContent()}
            {/if}
        </details>
    {:else}
        {#if label}
            {@render labelContent()}
        {/if}
        {#if content}
            {@render contentContent()}
        {/if}
    {/if}
</div>
{/if}

<style>
.infobox-block {
    margin: 0.5rem 0;
    background-color: color-mix(in srgb, var(--color, transparent) 10%, var(--nano-bg-primary-color));
    border: 1px solid var(--color, var(--nano-border-subtle-color));
    border-radius: 6px;
    padding: 0.175rem 0.625rem;
}

.infobox-label {
    font-size: 0.6875rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color, var(--nano-fg-muted-color));
    margin: 0;
}


.infobox-label-summary {
    display: block;
    cursor: pointer;
    list-style: none;
}


.infobox-content {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.35;
    color: var(--nano-fg-primary-color);
}
</style>
