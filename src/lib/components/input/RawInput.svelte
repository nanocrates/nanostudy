<script lang="ts">
  let { value = $bindable("") } = $props();
</script>

<div class="input-container">
    <input
        bind:value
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
