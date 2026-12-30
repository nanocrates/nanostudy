<script lang="ts">
    import './layout.css';
    import Header from "#lib/components/page/Header.svelte";
    import favicon from '#lib/assets/favicon.svg';

    let { children } = $props();
</script>

<svelte:head>
    <link rel="icon" href={favicon} />
    <title>Nanostudy - never lose a mark again</title>
</svelte:head>

<Header/>

<div class="content">
    {@render children()}
</div>

