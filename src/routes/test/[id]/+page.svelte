<script lang="ts">
    let { data } = $props();

    import TestWorkspace from "#lib/components/test/TestWorkspace.svelte";
</script>

<header class="title-header">
    <h2>{data.lesson.title}</h2>
</header>

<TestWorkspace lesson={data.lesson} questionIds={data.questionIds} />

<style>
.title-header {
    text-align: center;
    margin: 2rem 0;
}
</style>

