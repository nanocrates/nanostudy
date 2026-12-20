<script lang="ts">
    let { question, value = $bindable("") } = $props();

    import BasicQuestionDisplay from "#lib/components/question/basic/BasicQuestionDisplay.svelte";
    import RawInput from "#lib/components/input/RawInput.svelte";
</script>

<BasicQuestionDisplay {question} />
<RawInput bind:value />
