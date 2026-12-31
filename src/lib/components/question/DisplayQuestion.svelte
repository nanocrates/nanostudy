<script lang="ts">
  import type { QuestionDisplay } from "#lib/api/question/display.remote.ts";

  import HintDisplay from "#lib/components/question/display/HintDisplay.svelte";
  import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";

  let {
    questionDisplay,
  }: {
    questionDisplay: QuestionDisplay;
  } = $props();
</script>

<div class="card question-card">
  <PromptDisplay text={questionDisplay.prompt} />

  <HintDisplay text={questionDisplay.hint} />
</div>
