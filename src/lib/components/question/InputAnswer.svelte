<script lang="ts">
  import "mathlive";
  import type { AnswerInputType } from "#lib/server/question/input.ts";

  interface Props {
    type: AnswerInputType;
    value?: string;
  }

  let { type, value = $bindable() }: Props = $props();
</script>

{#if type === "raw"}
  <input bind:value type="text" class="answer-input-field" />
{:else if type === "maths"}
  <math-field
    value={value.replaceAll(/^\$|\$$/gu, "")}
    oninput={function () {
      value = this.value ? `$${this.value}$` : "";
    }}
    class="answer-input-field"
  ></math-field>
{/if}

<style>
  .answer-input-field {
    width: 100%;
    display: block;
  }
</style>
