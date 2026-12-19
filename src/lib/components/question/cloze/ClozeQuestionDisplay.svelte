<script lang="ts">
    let { question } = $props();
    let prompt = $derived(question.prompt.replaceAll("{}", "___"));

    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
</script>

<MathsRenderer>
    <span class="question-prompt">{@html prompt}</span>
</MathsRenderer>


{prompt}

