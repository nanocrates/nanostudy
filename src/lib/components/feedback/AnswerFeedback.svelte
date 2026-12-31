<script lang="ts">
  import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";
  import Infobox from "#lib/components/markup/Infobox.svelte";
  import AnswerDisplay from "#lib/components/question/display/AnswerDisplay.svelte";
  import ExplanationDisplay from "#lib/components/question/display/ExplanationDisplay.svelte";
  import HintDisplay from "#lib/components/question/display/HintDisplay.svelte";
  import DisplayQuestion from "#lib/components/question/DisplayQuestion.svelte";

  const { answerAttempt } = $props(),
    correctAnswer = $derived(answerAttempt.question.answer.display()),
    isMultiStep = $derived(Boolean(answerAttempt.steps?.length));
</script>

<!--<div class="card">-->
<!--  <DisplayQuestion question={answerAttempt.question} />-->

<!--  {#if answerAttempt.marksAwarded === answerAttempt.question.marks}-->
<!--    <span class="status-title correct">Correct!</span>-->
<!--    <Infobox label="Answer" content={correctAnswer} color="var(&#45;&#45;nano-fg-positive-color)" />-->
<!--  {:else}-->
<!--    <div class="status-title incorrect">Not quite right</div>-->
<!--    <Infobox label="Your answer" content={answerAttempt.studentAnswer} />-->
<!--    <Infobox label="Correct answer" color="var(&#45;&#45;nano-fg-negative-color)">-->
<!--      <AnswerDisplay text={answerAttempt.question?.answer?.display()} />-->
<!--    </Infobox>-->
<!--  {/if}-->

<!--  &lt;!&ndash; Ideally, we'd show the explanation, as it's more useful for reviewing answers. If there's no explanation though, we fall back to the hint! &ndash;&gt;-->
<!--  {#if answerAttempt?.question?.answer?.explanation()}-->
<!--    <ExplanationDisplay text={answerAttempt?.question?.answer?.explanation()} />-->
<!--  {:else}-->
<!--    <HintDisplay text={answerAttempt?.question?.answer?.hint()} />-->
<!--  {/if}-->

<!--  {#if isMultiStep}-->
<!--    <div class="steps-container">-->
<!--      <Infobox label="Steps breakdown" collapsible={true}>-->
<!--        {#each answerAttempt.steps as step}-->
<!--          <AnswerFeedback answerAttempt={step} />-->
<!--        {/each}-->
<!--      </Infobox>-->
<!--    </div>-->
<!--  {/if}-->
<!--</div>-->

answer feedback will be returning soon :)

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
