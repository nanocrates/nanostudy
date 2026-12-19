<script lang="ts">
    let { question } = $props();

    import BasicQuestionDisplay from "#lib/components/question/basic/BasicQuestionDisplay.svelte";
    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
</script>

<BasicQuestionDisplay {question} />

<span class="answer-text">{question.answer.display()}</span>

{#if question.answer.explanation()}
<details>
    <summary>View explanation</summary>
    <p>{question.answer.explanation()}</p>
</details>
{/if}

