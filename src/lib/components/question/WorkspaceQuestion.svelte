<script lang="ts">
  import { submitAnswer } from "#lib/api/question/submit.remote.ts";
  import type { QuestionDisplay } from "#lib/server/question/display.ts";
  import type { AnswerResult, AnswerSubmission } from "#lib/server/question/submit.ts";

  import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";
  import Button from "#lib/components/markup/Button.svelte";
  import DisplayQuestion from "#lib/components/question/DisplayQuestion.svelte";
  import InputAnswer from "#lib/components/question/InputAnswer.svelte";

  interface Props {
    questionDisplay: QuestionDisplay;
    onadvance: (answerResult: AnswerResult) => void;
  }
  let { questionDisplay, onadvance }: Props = $props();

  let answer: string = $state("");
  let answerResult = $state<AnswerResult>();

  async function pressSubmit(): Promise<void> {
    const answerSubmission: AnswerSubmission = {
      questionId: questionDisplay.id,
      studentAnswer: answer,
    };
    answerResult = await submitAnswer(answerSubmission);
  }

  async function pressNext(): Promise<void> {
    if (answerResult === undefined) {
      throw new Error(
        "Cannot advance without an answer result, the Next button should never have been visible.",
      );
    }
    onadvance(answerResult);
  }
</script>

<!--<svelte:window onkeydown={handleKeydown} />-->

{#if answerResult === undefined}
  <div class="card" role="group">
    <DisplayQuestion {questionDisplay} />
    <InputAnswer type={questionDisplay.inputType} bind:value={answer} />
    <Button text="Submit" onclick={pressSubmit} />
  </div>
{:else}
  <div class="card" role="group">
    <AnswerFeedback {questionDisplay} {answerResult} />
    <Button text="Next" onclick={pressNext} />
  </div>
{/if}
