<script lang="ts">
    let { text } = $props();

    import Infobox from "#lib/components/markup/Infobox.svelte";
    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
</script>

<Infobox label="Explanation" content={text} collapsible={true} />

