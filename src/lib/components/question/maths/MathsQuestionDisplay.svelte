<script lang="ts">
    let { question } = $props();

    import BasicQuestionDisplay from "#lib/components/question/basic/BasicQuestionDisplay.svelte";
</script>

<BasicQuestionDisplay {question} />

