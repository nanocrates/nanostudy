<script lang="ts">
  import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";
  import DisplayQuestion from "#lib/components/question/DisplayQuestion.svelte";
  import PreviewQuestion from "#lib/components/question/PreviewQuestion.svelte";
  import QuestionWorkspace from "#lib/components/question/QuestionWorkspace.svelte";

  let { question, value = $bindable() } = $props();

  let currentStepIndex = $state(1),
    currentStep = $derived(question.steps[currentStepIndex - 1]),
    answers = [],
    currentAnswerAttempt = $state();

  function submitAnswer(attempt) {
    question.steps[currentStepIndex - 1].answer = attempt.question.answer;
    currentAnswerAttempt = attempt;
    answers.push(attempt);
    if (currentStepIndex >= question.steps.length) {
      finishQuestion();
    }
  }

  function advanceStep() {
    currentAnswerAttempt = undefined;
    currentStepIndex += 1;
  }

  function finishQuestion() {
    question.answer = answers.at(-1).question.answer;
    value = {
      // TODO: actually log the question in some new way
    };
  }
</script>

<DisplayQuestion {question} />

{#each question.steps.slice(0, currentStepIndex - 1) as step, stepIndex}
  <PreviewQuestion question={step} />
{/each}

{#if currentAnswerAttempt === null}
  <p>Step {currentStepIndex}</p>
  <QuestionWorkspace question={currentStep} submit={submitAnswer} />
{:else}
  <AnswerFeedback answerAttempt={currentAnswerAttempt} />
  <div>
    {#if currentStepIndex < question.steps.length}
      <button class="btn" onclick={advanceStep}>Next Step</button>
    {/if}
  </div>
{/if}
