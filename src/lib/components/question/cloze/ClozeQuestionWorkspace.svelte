<script lang="ts">
    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";

    let { question, value = $bindable(""), onsubmit } = $props();

    let parts = $derived(question.prompt.split("{}"));

    let answers = $state<string[]>([]);

    $effect(() => {
        answers = Array(Math.max(0, parts.length - 1)).fill("");
    });

    $effect(() => {
        value = answers.join("; ");
    });
</script>

<MathsRenderer>
    <span class="question-prompt">
        {#each parts as part, i}
            {part}
            {#if i < parts.length - 1}
                <input
                    type="text"
                    class="answer-input"
                    id="answer-input-{i}"
                    bind:value={answers[i]}
                />
            {/if}
        {/each}
    </span>
</MathsRenderer>

