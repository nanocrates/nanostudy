<script lang="ts">
    let { question, submit } = $props();

    import MathsQuestionDisplay from "#lib/components/question/basic/BasicQuestionDisplay.svelte";
    import MathsInput from "#lib/components/input/MathsInput.svelte";
</script>

<MathsQuestionDisplay {question} />
<MathsInput submit={submit} />
