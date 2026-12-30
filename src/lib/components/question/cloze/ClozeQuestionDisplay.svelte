<script lang="ts">
    let { question } = $props(),
     prompt = $derived(question.prompt.replaceAll("[[]]", "___"));

    import PromptDisplay from "#lib/components/question/display/PromptDisplay.svelte";
</script>

<PromptDisplay text={prompt} />

