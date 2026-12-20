<script lang="ts">
    import QuestionDisplay from "#lib/components/question/QuestionDisplay.svelte";
    import AnswerDisplay from "#lib/components/question/display/AnswerDisplay.svelte";
    import HintDisplay from "#lib/components/question/display/HintDisplay.svelte";
    import ExplanationDisplay from "#lib/components/question/display/ExplanationDisplay.svelte";
    import Infobox from "#lib/components/markup/Infobox.svelte";

    const { answerAttempt } = $props();

    const correctAnswer = $derived(answerAttempt.question.answer.display());
    const isMultiStep = $derived(Boolean(answerAttempt.steps?.length));
</script>

<div class="feedback-card">
    <QuestionDisplay question={answerAttempt.question} />

    {#if answerAttempt.marksAwarded === answerAttempt.question.marks}
        <span class="status-title correct">Correct!</span>
        <Infobox label="Answer" content={correctAnswer} />
    {:else}
        <div class="status-title incorrect">Not quite right</div>
        <Infobox label="Your answer" content={answerAttempt.studentAnswer} />
        <Infobox label="Correct answer" content={correctAnswer} />
    {/if}

    <HintDisplay text={answerAttempt?.question?.answer?.hint()} />
    <ExplanationDisplay text={answerAttempt?.question?.answer?.explanation()} />

    {#if isMultiStep}
        <div class="steps-container">
            <Infobox label="Steps breakdown" collapsible={true}>
                {#each answerAttempt.steps as step}
                    <svelte:self answerAttempt={step} />
                {/each}
            </Infobox>
        </div>
    {/if}
</div>

<style>
    .feedback-card {
        padding: 0.75rem;
        border: 1px solid var(--nano-border-color);
        border-radius: 8px;
        background-color: var(--nano-bg-surface-color);
        margin-bottom: 0.625rem;
    }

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

    .steps-label {
        margin-bottom: 0.375rem;
    }
</style>
