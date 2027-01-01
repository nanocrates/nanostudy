<script lang="ts">
  import type { QuestionDisplay } from "#lib/server/question/display.ts";
  import type { AnswerResult } from "#lib/server/question/submit.ts";

  import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";
  import Infobox from "#lib/components/markup/Infobox.svelte";
  import AnswerDisplay from "#lib/components/question/display/AnswerDisplay.svelte";
  import ExplanationDisplay from "#lib/components/question/display/ExplanationDisplay.svelte";
  import HintDisplay from "#lib/components/question/display/HintDisplay.svelte";
  import DisplayQuestion from "#lib/components/question/DisplayQuestion.svelte";

  interface Props {
    questionDisplay: QuestionDisplay;
    answerResult: AnswerResult;
  }

  const { questionDisplay, answerResult }: Props = $props();
  const correctAnswer = $derived(answerResult.correctAnswer);
  const isMultiStep = $derived(Boolean(answerResult.steps?.length));
</script>

<div class="card">
  <DisplayQuestion {questionDisplay} />

  {#if answerResult.marksAwarded === answerResult.maxMarks}
    <span class="status-title correct">Correct!</span>
    <Infobox label="Answer" content={correctAnswer} color="var(--nano-fg-positive-color)" />
  {:else}
    <div class="status-title incorrect">Not quite right</div>
    <Infobox label="Your answer" content={answerResult.studentAnswer} />
    <Infobox label="Correct answer" color="var(--nano-fg-negative-color)">
      <AnswerDisplay text={answerResult.correctAnswer} />
    </Infobox>
  {/if}

  <!-- Ideally, we'd show the explanation, as it's more useful for reviewing answers. If there's no explanation though, we fall back to the hint! -->
  {#if answerResult.explanation}
    <ExplanationDisplay text={answerResult.explanation} />
  {:else}
    <HintDisplay text={answerResult.hint} />
  {/if}

  {#if isMultiStep}
    <div class="steps-container">
      <Infobox label="Steps breakdown" collapsible={true}>
        {#each answerResult.steps as step}
          <AnswerFeedback answerAttempt={step} />
        {/each}
      </Infobox>
    </div>
  {/if}
</div>

<style>
  .correct {
    color: var(--nano-fg-positive-color);
  }

  .incorrect {
    color: var(--nano-fg-negative-color);
  }

  .status-title {
    font-weight: 700;
    font-size: 0.8125rem;
    margin-right: 0.5rem;
    margin-left: 0.15rem;
  }

  .steps-container {
    margin-top: 0.625rem;
    padding-left: 0.625rem;
    border-left: 2px solid var(--nano-border-color);
  }
</style>
