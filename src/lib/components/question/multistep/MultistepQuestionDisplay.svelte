<script lang="ts">
    let { question } = $props();

    import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";
</script>

<PromptDisplay prompt={question.prompt} />

