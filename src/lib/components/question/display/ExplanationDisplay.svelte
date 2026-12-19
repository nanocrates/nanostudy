<script lang="ts">
    let { text } = $props();

    import Infobox from "#lib/components/markup/Infobox.svelte";
    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
</script>

<Infobox label="View explanation" content={text} collapsible={true} />
