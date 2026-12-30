<script lang="ts">
    import { QuestionAttempt } from "#lib/types/question";
    import { Lesson } from "#lib/types/lesson";
    import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";

    interface Props {
        lesson: Lesson | null;
        results: QuestionAttempt[];
    }
    let { lesson = null, results }: Props = $props();

    let correctCount = $derived(results.reduce((count, result) => count + result.marksAwarded, 0));
    let totalMarks = $derived(results.reduce((total, result) => total + result.question.marks, 0));
    let correctPercentage = $derived(Math.round((correctCount / totalMarks) * 100));
</script>

<div class="main-content">
    <div class="summary-card">
        <h3>Test complete!</h3>
        <p class="score">You got <b>{correctCount}</b> out of <b>{totalMarks}</b> available marks (<b>{correctPercentage}%</b> accuracy).</p>
        <p class="subtext">Here's a breakdown of what went well and the topics to work on next:</p>
    </div>

    <div class="feedback-list">
        {#each results as result}
            <AnswerFeedback answerAttempt={result} />
        {/each}
    </div>

    <div class="actions">
        <a href="/home" class="btn">Return to home</a>
        {#if lesson}
            <a href="/lesson/{lesson.id}" class="btn">Return to lesson</a>
        {/if}
    </div>
</div>

<style>
    .summary-card {
        text-align: center;
        margin-bottom: 1.25rem;
        padding-bottom: 1rem;
    }

    .score {
        font-size: 1.0625rem;
        margin: 0.375rem 0 0.25rem;
        color: var(--nano-fg-primary-color);
    }

    .subtext {
        font-size: 0.875rem;
        color: var(--nano-fg-secondary-color);
        padding-bottom: 0rem;
    }

    .feedback-list {
        margin-bottom: 1.5rem;
    }

    .actions {
        text-align: center;
    }
</style>
