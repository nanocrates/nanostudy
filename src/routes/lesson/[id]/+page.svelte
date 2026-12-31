<script lang="ts">
  import LessonCard from "#lib/components/curriculum/LessonCard.svelte";
  import LearnButton from "#lib/components/lesson/LearnButton.svelte";
  import ReadContentDisplay from "#lib/components/lesson/ReadContentDisplay.svelte";
  import TestButton from "#lib/components/lesson/TestButton.svelte";
  import PreviewQuestion from "#lib/components/question/PreviewQuestion.svelte";
  import MarkdownRenderer from "#lib/components/renderer/MarkdownRenderer.svelte";
  import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";

  let { data } = $props();
</script>

<h3 class="lesson-title">{data.lesson.title}</h3>

<div class="lesson-container card">
  <div class="center">
    <LearnButton lesson={data.lesson} />
    <TestButton lesson={data.lesson} />
  </div>

  {#if data.prerequisites.length}
    <hr />
    <h3>Prerequisites</h3>
    <span class="subtext">
      We recommend practising these topics before attempting {data.lesson.title.toLowerCase()}:
    </span>
    <br />

    {#each data.prerequisites as prerequisite}
      <LessonCard lesson={prerequisite} />
    {/each}
  {/if}

  <hr />

  <MathsRenderer>
    <MarkdownRenderer>
      <ReadContentDisplay readContent={data.lesson.readContent} />
    </MarkdownRenderer>
  </MathsRenderer>
  <hr />

  <h3>Lesson content</h3>
  <p>
    You may want to try the Test or Learn mode <i>before</i> reading this - as the content below may
    contain 'spoilers' about the questions.
  </p>

  {#each data.questionPreviews as questionPreview}
    <PreviewQuestion {questionPreview} />
  {/each}
</div>

<style>
  .lesson-container {
    padding: 1rem;
  }

  .lesson-title {
    width: auto;
  }
</style>
