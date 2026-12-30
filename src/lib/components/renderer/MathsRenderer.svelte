<script>
    import renderMathInElement from 'katex/dist/contrib/auto-render';
    import 'katex/dist/katex.min.css';

    let { children } = $props(),
     container;

    $effect(() => {
        if (!container) {return;}
        renderMathInElement(container, {
            delimiters: [
                { display: true, left: '$$', right: '$$' },
                { display: false, left: '$', right: '$' },
            ],
            throwOnError: false,
        });
    });
</script>

<div bind:this={container}>
    {@render children?.()}
</div>
