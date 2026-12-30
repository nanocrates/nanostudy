<script lang="ts">
  let { question } = $props();

  import AnswerDisplay from "#lib/components/question/display/AnswerDisplay.svelte";
  import ExplanationDisplay from "#lib/components/question/display/ExplanationDisplay.svelte";
  import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";
</script>

<PromptDisplay text={question.prompt} />
<AnswerDisplay text={question.answer.display()} />
