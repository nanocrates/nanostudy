<script lang="ts">
    let { text, useHtml = false } = $props();

    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
</script>

<span class="question-prompt-display">
    <MathsRenderer>
        {#if useHtml} {@html text} {:else} {text} {/if}
    </MathsRenderer>
</span>

