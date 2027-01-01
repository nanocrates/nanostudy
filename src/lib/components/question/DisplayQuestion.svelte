<script lang="ts">
  import type { QuestionDisplay } from "#lib/server/question/display.ts";

  import HintDisplay from "#lib/components/question/display/HintDisplay.svelte";
  import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";

  interface Props {
    questionDisplay: QuestionDisplay;
  }

  let { questionDisplay }: Props = $props();
</script>

<div class="card question-card">
  <PromptDisplay text={questionDisplay.prompt} />

  <HintDisplay text={questionDisplay.hint} />
</div>
