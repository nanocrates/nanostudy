<script lang="ts">
  let { questionIds, lesson = undefined, hideMetadata = false } = $props();

  import { getQuestion } from "#lib/api/question.remote.ts";
  import { logTest, logTestQuestion } from "#lib/api/statistics.remote.ts";
  import type { QuestionAttempt, TestAttempt } from "#lib/server/question/answer.ts";

  import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";
  import QuestionWorkspace from "#lib/components/question/QuestionWorkspace.svelte";
  import TestCompletionSummary from "#lib/components/test/TestCompletionSummary.svelte";

  let currentQuestionNumber = $state(1),
    currentQuestionId = $derived(questionIds[currentQuestionNumber - 1]),
    currentQuestion = $state(),
    questionAttempts = $state([]),
    currentAnswerAttempt = $state();

  $effect(() => {
    const id = currentQuestionId;
    if (!id) {
      return;
    }

    currentQuestion = undefined;

    let cancelled = false;
    getQuestion({ questionId: id }).then((res) => {
      if (!cancelled) {
        currentQuestion = res;
      }
    });

    return () => {
      cancelled = true;
    };
  });

  async function submitAnswer(value) {
    currentAnswerAttempt = value;
    questionAttempts.push(currentAnswerAttempt);
    await logTestQuestionAnswer(currentAnswerAttempt);
  }

  function handleKeydown(event) {
    if (!currentAnswerAttempt) {
      return;
    }
    if (event.key !== "Enter") {
      return;
    }

    event.preventDefault();
    advanceQuestion();
  }

  async function advanceQuestion() {
    currentAnswerAttempt = undefined;
    currentQuestion = undefined;
    currentQuestionNumber += 1;

    if (currentQuestionNumber > questionIds.length) {
      await logTestAnswers(questionAttempts);
    }
  }

  async function logTestQuestionAnswer(answer: QuestionAttempt) {
    await logTestQuestion({ attempt: answer });
  }

  async function logTestAnswers(answers: QuestionAttempt[]) {
    if (!lesson) {
      return; // Don't log the test itself if it wasn't for an actual lesson.
    }
    const marksAwarded = answers.reduce((sum, attempt) => sum + attempt.marksAwarded, 0);
    const maxMarks = answers.reduce((sum, attempt) => sum + attempt.question.marks, 0);
    await logTest({
      lessonId: lesson.id,
      marksAwarded,
      maxMarks,
    });
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div id="test-workspace" role="group">
  {#if currentQuestionNumber <= questionIds.length}
    {#if !hideMetadata}
      <div class="card tight">Question {currentQuestionNumber} of {questionIds.length}</div>
      <br />
    {/if}

    {#if currentAnswerAttempt === null}
      {#if currentQuestion}
        {#key currentQuestion.id}
          <QuestionWorkspace question={currentQuestion} submit={submitAnswer} />
        {/key}
      {:else}
        <div>Loading question...</div>
      {/if}
    {:else}
      {#key currentAnswerAttempt}
        <div>
          <AnswerFeedback answerAttempt={currentAnswerAttempt} />
        </div>
        <div>
          <button class="btn" onclick={advanceQuestion}>Next Question</button>
        </div>
      {/key}
    {/if}
  {:else}
    <TestCompletionSummary {lesson} results={questionAttempts} />
  {/if}
</div>
