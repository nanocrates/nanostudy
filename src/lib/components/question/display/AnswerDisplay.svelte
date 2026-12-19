<script lang="ts">
    let { text } = $props();

    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
</script>

<span class="question-answer-display">
    <MathsRenderer>
        {text}
    </MathsRenderer>
</span>

