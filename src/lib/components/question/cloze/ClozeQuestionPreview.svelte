<script lang="ts">
    let { question } = $props();

    import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";

    const questionHtml = $derived(() => {
        let html = question.prompt;
        for (const validAnswer of question.answer.answerBoxes) {
            const answerDisplay = `<span class='answer-display'>${validAnswer[0]}</span>`;
            html = html.replace("{}", answerDisplay);
        }
        return html;
    });
</script>

<PromptDisplay text={questionHtml} useHtml={true} />

<style>
</style>

