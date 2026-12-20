<script lang="ts">
    let { questionIds, lesson, hideMetadata } = $props();

    import RawInput from "#lib/components/input/RawInput.svelte"
    import QuestionWorkspace from "#lib/components/question/QuestionWorkspace.svelte";
    import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";
    import TestCompletionSummary from "#lib/components/test/TestCompletionSummary.svelte";
    import { getQuestion } from "#lib/api/question.remote.ts";
    import { logTestQuestion } from "#lib/api/statistics.remote.ts";

    let currentQuestionNumber = $state(1);
    let currentQuestionId = $derived(questionIds[currentQuestionNumber - 1]);
    let currentQuestion = $state(null);

    let questionAttempts = $state([]);
    let currentAnswerAttempt = $state(null);

    $effect(() => {
        const id = currentQuestionId;
        if (!id) return;

        currentQuestion = null;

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
        logTestQuestionAnswer(currentAnswerAttempt);
    }

    async function advanceQuestion() {
        currentAnswerAttempt = null;
        currentQuestion = null;
        currentQuestionNumber++;
    }

    async function logTestQuestionAnswer(answer: QuestionAttempt) {
        console.log("Logging test answer", answer);
        await logTestQuestion({attempt: answer});
    }
</script>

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
<TestCompletionSummary lesson={lesson} results={questionAttempts} />
{/if}
