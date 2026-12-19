<script lang="ts">
    let { question, submit } = $props();

    import BasicQuestionDisplay from "#lib/components/question/basic/BasicQuestionDisplay.svelte";
    import RawInput from "#lib/components/input/RawInput.svelte";
</script>

<BasicQuestionDisplay {question} />
<RawInput submit={submit} />
