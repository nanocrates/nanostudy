<script lang="ts">
    let { question } = $props();

    import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";

    let questionHtml = question.prompt;
    for (const validAnswer of question.answer.answerBoxes) {
        let answerDisplay = `<span class='answer-display'>${validAnswer[0]}</span>`;
        questionHtml = questionHtml.replace("{}", answerDisplay);
    }
</script>

<PromptDisplay text={questionHtml} useHtml={true} />

<style>
</style>

