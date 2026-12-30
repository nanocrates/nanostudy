<script lang="ts">
    import { Question, QuestionAttempt } from "#lib/types/question";
    import MarksDisplay from "#lib/components/markup/MarkDisplay.svelte";
    import QuestionDisplay from "#lib/components/question/QuestionDisplay.svelte";
    import BasicQuestionWorkspace from "#lib/components/question/basic/BasicQuestionWorkspace.svelte";
    import ClozeQuestionWorkspace from "#lib/components/question/cloze/ClozeQuestionWorkspace.svelte";
    import MultistepQuestionWorkspace from "#lib/components/question/multistep/MultistepQuestionWorkspace.svelte";
    import MathsQuestionWorkspace from "#lib/components/question/maths/MathsQuestionWorkspace.svelte";
    import MultimathsQuestionWorkspace from "#lib/components/question/multimaths/MultimathsQuestionWorkspace.svelte";
    import HintDisplay from "#lib/components/question/display/HintDisplay.svelte";

    interface Props {
        question: Question;
        submit: (value: string | QuestionAttempt) => void;
    }

    let { question, submit }: Props = $props();

    let value: string | QuestionAttempt | null = $state("")
    let canSubmit = $derived(question.type !== "multistep" && question.type !== "multimaths" || value);

    function handleKeydown(event) {
        if (!canSubmit) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            submitAnswer();
        }
    }

    async function submitAnswer() {
        if (!canSubmit) return;
        let result: QuestionAttempt;
        if (value instanceof QuestionAttempt) {
            result = value;
        } else {
            let marks = question.answer.awardMarks(value, question.marks);
            result = new QuestionAttempt(question, marks, value);
        }
        submitCheckedAnswer(result);
    }

    async function submitCheckedAnswer(answer: QuestionAttempt) {
        submit(answer);
    }
</script>

<svelte:window onkeydown={handleKeydown} />
<div class="card" role="group">

    <MarksDisplay marks={question.marks} />

    {#if question.type === "basic"}
        <BasicQuestionWorkspace {question} bind:value />
    {:else if question.type === "cloze"}
        <ClozeQuestionWorkspace {question} bind:value />
    {:else if question.type === "maths"}
        <MathsQuestionWorkspace {question} bind:value />
    {:else if question.type === "multistep"}
        <MultistepQuestionWorkspace {question} bind:value />
    {:else if question.type === "multimaths"}
        <MultimathsQuestionWorkspace {question} bind:value />
    {:else}
        <div>Loading question...</div>
    {/if}

    <HintDisplay text={question.answer.hint()} />

    {#if canSubmit}
        <button class="btn btn-accent" onclick={submitAnswer}>Submit</button>
    {/if}
</div>
