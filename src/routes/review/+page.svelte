<script lang="ts">
    let { data } = $props();

    import TestWorkspace from "#lib/components/test/TestWorkspace.svelte";

    const questionIds = data.reviewSchedule.questions.map((q) => q.questionId);
</script>

<header class="title-header">
    <h2>Review Forgotten Topics</h2>
</header>

<TestWorkspace questionIds={questionIds} />

<style>
.title-header {
    text-align: center;
    margin: 2rem 0;
}
</style>

