<script lang="ts">
    let { question, value = $bindable("") } = $props();

    import QuestionDisplay from "#lib/components/question/QuestionDisplay.svelte";
    import MathsInput from "#lib/components/input/MathsInput.svelte";
</script>

<QuestionDisplay question={question} />
<MathsInput bind:value />

