<script lang="ts">
  import type { QuestionPreview } from "#lib/api/question/preview.remote.ts";

  import AnswerDisplay from "#lib/components/question/display/AnswerDisplay.svelte";
  import ExplanationDisplay from "#lib/components/question/display/ExplanationDisplay.svelte";
  import HintDisplay from "#lib/components/question/display/HintDisplay.svelte";
  import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";

  let {
    questionPreview,
  }: {
    questionPreview: QuestionPreview;
  } = $props();
</script>

<div class="card question-card">
  <PromptDisplay text={questionPreview.prompt} />
  <AnswerDisplay text={questionPreview.answer} />

  {#if !questionPreview.explanation}
    <!-- show the hint only if there's no explanation, as a hint is better than nothing -->
    <HintDisplay text={questionPreview.hint} />
  {/if}
  <ExplanationDisplay text={questionPreview.explanation} />
</div>
