<script lang="ts">
    let { question } = $props();

    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";

    let questionHtml = question.prompt;
    for (const validAnswer of question.answer.answerBoxes) {
        let answerDisplay = `<span class='answer-display'>${validAnswer[0]}</span>`;
        questionHtml = questionHtml.replace("{}", answerDisplay);
    }
</script>

<span class="question-prompt">
    <MathsRenderer>
        {@html questionHtml}
    </MathsRenderer>
</span>

{#if question.answer.explanation()}
<details>
    <summary>View explanation</summary>
    <p>{question.answer.explanation()}</p>
</details>
{/if}

<style>
</style>

