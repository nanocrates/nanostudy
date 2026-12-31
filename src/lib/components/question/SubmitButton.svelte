<script lang="ts">
  interface Props {
    onsubmit: () => void;
  }
  let { onsubmit }: Props = $props();
</script>

<button class="btn btn-accent" onclick={() => onsubmit()}>Submit</button>
