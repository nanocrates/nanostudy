<script lang="ts">
  let { question, value = $bindable() } = $props();

  import RawInput from "#lib/components/input/RawInput.svelte";
  import BasicQuestionDisplay from "#lib/components/question/basic/BasicQuestionDisplay.svelte";
</script>

<BasicQuestionDisplay {question} />
<RawInput bind:value />
