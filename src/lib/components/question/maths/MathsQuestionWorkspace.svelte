<script lang="ts">
  let { question, value = $bindable() } = $props();

  import MathsInput from "#lib/components/input/MathsInput.svelte";
  import DisplayQuestion from "#lib/components/question/DisplayQuestion.svelte";
</script>

<DisplayQuestion {question} />
<MathsInput bind:value />
