<script lang="ts">
  import type { QuestionDisplay } from "#lib/server/question/display.ts";

  import DisplayQuestion from "#lib/components/question/DisplayQuestion.svelte";
  import InputAnswer from "#lib/components/question/InputAnswer.svelte";
  import SubmitButton from "#lib/components/question/SubmitButton.svelte";

  interface Props {
    questionDisplay: QuestionDisplay;
  }
  let { questionDisplay }: Props = $props();

  let answer: string | null = $state("");

  function submitAnswer() {}
</script>

<!--<svelte:window onkeydown={handleKeydown} />-->

<div class="card" role="group">
  <DisplayQuestion {questionDisplay} />
  <InputAnswer type={questionDisplay.inputType} bind:value={answer} />
  <SubmitButton onsubmit={submitAnswer} />
</div>
