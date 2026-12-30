<script lang="ts">
  let { question, value = $bindable() } = $props();

  import MathsInput from "#lib/components/input/MathsInput.svelte";
  import QuestionDisplay from "#lib/components/question/QuestionDisplay.svelte";
</script>

<QuestionDisplay {question} />
<MathsInput bind:value />
