<script lang="ts">
    let { question } = $props();

    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
</script>

<span class="question-prompt">
    <MathsRenderer>
        {question.prompt}
    </MathsRenderer>
</span>

