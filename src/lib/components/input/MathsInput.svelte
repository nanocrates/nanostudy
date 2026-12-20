<script lang="ts">
  import "mathlive";
  import type { MathfieldElement, MathfieldElementAttributes } from "mathlive";

  type Props = {
    value?: string;
  } & Partial<MathfieldElementAttributes>;

  let { value = $bindable(""), ...rest }: Props = $props();

  let raw = $derived(value.replace(/^\$|\$$/g, ""));
</script>

<math-field
  value={raw}
  oninput={(e: Event) => {
    const v = (e.currentTarget as MathfieldElement).value;
    value = v ? `$${v}$` : "";
  }}
  {...rest}
></math-field>

<style>
  math-field {
    display: inline-block;
    width: 100%;
    min-width: 250px;
    padding: 0.5rem;
    border: 1px solid #ccc;
    border-radius: 4px;
    font-size: 1.5rem;
    --contains-highlight-background-color: rgba(0, 0, 0, 0.05);
    --selection-background-color: rgba(45, 106, 79, 0.2);
    --selection-color: inherit;
  }
</style>

