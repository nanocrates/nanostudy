<script lang="ts">
  let { data } = $props();

  import WorkspaceTest from "#lib/components/test/WorkspaceTest.svelte";
</script>

<header class="title-header">
  <h2>{data.lesson.title}</h2>
</header>

<WorkspaceTest lesson={data.lesson} questionIds={data.questionIds} />

<style>
  .title-header {
    text-align: center;
    margin: 2rem 0;
  }
</style>
