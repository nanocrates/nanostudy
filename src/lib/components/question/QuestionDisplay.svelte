<script lang="ts">
    let { question } = $props();
    import MarksDisplay from "#lib/components/markup/MarkDisplay.svelte";

    import BasicQuestionDisplay from "#lib/components/question/basic/BasicQuestionDisplay.svelte";
    import ClozeQuestionDisplay from "#lib/components/question/cloze/ClozeQuestionDisplay.svelte";
    import MultistepQuestionDisplay from "#lib/components/question/multistep/MultistepQuestionDisplay.svelte";
    import MathsQuestionDisplay from "#lib/components/question/maths/MathsQuestionDisplay.svelte";
    import MultimathsQuestionDisplay from "#lib/components/question/multimaths/MultimathsQuestionDisplay.svelte";
</script>

<div class="card">

{#if question.type === "basic"}
    <BasicQuestionDisplay {question} />
{:else if question.type === "cloze"}
    <ClozeQuestionDisplay {question} />
{:else if question.type === "multistep"}
    <MultistepQuestionDisplay {question} />
{:else if question.type === "maths"}
    <MathsQuestionDisplay {question} />
{:else if question.type === "multimaths"}
    <MultimathsQuestionDisplay {question} />
{:else}
    <div>Loading question display...</div>
{/if}

</div>
