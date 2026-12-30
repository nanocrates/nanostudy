<script lang="ts">
  import "./layout.css";
  import favicon from "#lib/assets/favicon.svg";

  import Header from "#lib/components/page/Header.svelte";

  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
  <title>Nanostudy - never lose a mark again</title>
</svelte:head>

<Header />

<div class="content">
  {@render children()}
</div>
