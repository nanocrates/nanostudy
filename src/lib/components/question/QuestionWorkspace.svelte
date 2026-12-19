<script lang="ts">
    import { Question, QuestionAttempt } from "#lib/types/question";
    import { logTestQuestion } from "#lib/api/statistics.remote.ts";
    import MarksDisplay from "#lib/components/markup/MarkDisplay.svelte";
    import QuestionDisplay from "#lib/components/question/QuestionDisplay.svelte";
    import BasicQuestionWorkspace from "#lib/components/question/basic/BasicQuestionWorkspace.svelte";
    import ClozeQuestionWorkspace from "#lib/components/question/cloze/ClozeQuestionWorkspace.svelte";
    import MultistepQuestionWorkspace from "#lib/components/question/multistep/MultistepQuestionWorkspace.svelte";
    import MathsQuestionWorkspace from "#lib/components/question/maths/MathsQuestionWorkspace.svelte";
    import MultimathsQuestionWorkspace from "#lib/components/question/multimaths/MultimathsQuestionWorkspace.svelte";

    interface Props {
        question: Question;
        submit: (value: string) => void;
    }

    let { question, submit }: Props = $props();

    async function submitAnswer(value) {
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
        await logTestAnswer(answer);
    }
</script>

<div class="card">

<MarksDisplay marks={question.marks} />

{#if question.type === "basic"}
<BasicQuestionWorkspace {question} submit={submitAnswer} />
{:else if question.type === "cloze"}
<ClozeQuestionWorkspace {question} submit={submitAnswer} />
{:else if question.type === "multistep"}
<MultistepQuestionWorkspace {question} submit={submitAnswer} />
{:else if question.type === "maths"}
<MathsQuestionWorkspace {question} submit={submitAnswer} />
{:else if question.type === "multimaths"}
<MultimathsQuestionWorkspace {question} submit={submitAnswer} />
{:else}
    <div>Loading question...</div>
{/if}

</div>
