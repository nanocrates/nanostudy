<script>
    import renderMathInElement from 'katex/dist/contrib/auto-render';
    import 'katex/dist/katex.min.css';

    let { children } = $props();
    let container;

    $effect(() => {
        if (!container) return;
        renderMathInElement(container, {
            delimiters: [
                { left: '$$', right: '$$', display: true },
                { left: '$', right: '$', display: false },
            ],
            throwOnError: false,
        });
    });
</script>

<div bind:this={container}>
    {@render children?.()}
</div>
