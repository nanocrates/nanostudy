<script lang="ts">
  let { question } = $props();

  import BasicQuestionPreview from "#lib/components/question/basic/BasicQuestionPreview.svelte";
  import ClozeQuestionPreview from "#lib/components/question/cloze/ClozeQuestionPreview.svelte";
  import ExplanationDisplay from "#lib/components/question/display/ExplanationDisplay.svelte";
  import MathsQuestionPreview from "#lib/components/question/maths/MathsQuestionPreview.svelte";
  import MultimathsQuestionPreview from "#lib/components/question/multimaths/MultimathsQuestionPreview.svelte";
  import MultistepQuestionPreview from "#lib/components/question/multistep/MultistepQuestionPreview.svelte";
</script>

<div class="card question-card">
  {#if question.type === "basic"}
    <BasicQuestionPreview {question} />
  {:else if question.type === "cloze"}
    <ClozeQuestionPreview {question} />
  {:else if question.type === "multistep"}
    <MultistepQuestionPreview {question} />
  {:else if question.type === "maths"}
    <MathsQuestionPreview {question} />
  {:else if question.type === "multimaths"}
    <MultimathsQuestionPreview {question} />
  {:else}
    <div>Loading question preview...</div>
  {/if}

  <ExplanationDisplay text={question.answer.explanation()} />
</div>
