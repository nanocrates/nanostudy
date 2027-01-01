<script lang="ts">
  interface Props {
    text: string;
    onclick: () => void;
  }
  let { text, onclick }: Props = $props();
</script>

<button class="btn btn-accent" {onclick}>{text}</button>
