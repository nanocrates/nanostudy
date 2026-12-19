<script lang="ts">
  type Props = {
    value: string;
  };

  let { value }: Props = $props();
</script>

<div class="input-container">
    <input
        bind:value={value}
        type="text"
        class="text-input text-input-accent"
    />
</div>

<style>
  .input-container {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
  }

  .text-input {
    flex: 1;
    width: 100%;
  }
</style>
