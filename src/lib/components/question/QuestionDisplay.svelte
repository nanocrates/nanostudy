<script lang="ts">
    let { question } = $props();
    import MarksDisplay from "#lib/components/markup/MarkDisplay.svelte";

    import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";
    import ClozeQuestionDisplay from "#lib/components/question/cloze/ClozeQuestionDisplay.svelte";
    import MultistepQuestionDisplay from "#lib/components/question/multistep/MultistepQuestionDisplay.svelte";
    import MathsQuestionDisplay from "#lib/components/question/maths/MathsQuestionDisplay.svelte";
    import MultimathsQuestionDisplay from "#lib/components/question/multimaths/MultimathsQuestionDisplay.svelte";
</script>

{#if question?.type === "cloze"}
<ClozeQuestionDisplay {question} />
{:else if question?.type}
    <PromptDisplay text={question.prompt} />
{:else}
    <div>Loading question display...</div>
{/if}

