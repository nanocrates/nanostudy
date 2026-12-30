<script lang="ts">
  let { question } = $props(),
    finalAnswer = $derived(question.answer.display());
  import AnswerDisplay from "#lib/components/question/display/AnswerDisplay.svelte";
  import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";
  import QuestionPreview from "#lib/components/question/QuestionPreview.svelte";
</script>

<PromptDisplay text={question.prompt} />
<AnswerDisplay text={finalAnswer} />

<details>
  <summary>View steps</summary>
  {#each question.steps as step, index}
    <div class="step">
      <QuestionPreview question={step} />
    </div>
  {/each}
</details>
