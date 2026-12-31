<script lang="ts">
  let { question } = $props(),
    finalAnswer = $derived(question.answer.display());
  import PreviewQuestion from "#lib/components/question/PreviewQuestion.svelte";
</script>

<h3>{question.prompt}</h3>
<p class="answer-text">{finalAnswer}</p>

<details>
  <summary>View steps</summary>
  {#each question.steps as step, index}
    <div class="step">
      <PreviewQuestion question={step} />
    </div>
  {/each}
</details>
