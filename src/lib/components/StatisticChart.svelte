<script>
  import Chart from 'chart.js/auto';

  let { type = 'doughnut', data = null, options = {}, centerText = null, size = 250 } = $props();

  const centerTextPlugin = {
    id: 'centerText',
    beforeDraw(chart) {
      if (!centerText) return;
      const { ctx, chartArea: { top, bottom, left, right } } = chart;
      const x = (left + right) / 2;
      const y = (top + bottom) / 2;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = "bold 32px 'Helvetica Neue', Helvetica, Arial, sans-serif";
      ctx.fillStyle = '#111827';
      ctx.fillText(centerText.value, x, y - 10);
      ctx.font = "13px 'Helvetica Neue', Helvetica, Arial, sans-serif";
      ctx.fillStyle = '#666';
      ctx.fillText(centerText.label, x, y + 18);
      ctx.restore();
    }
  };

  function renderChart(node, config) {
    const instance = new Chart(node, {
      type: config.type,
      data: config.data,
      options: {
        responsive: false,
        devicePixelRatio: 4,
        ...config.options
      },
      plugins: [centerTextPlugin]
    });

    return {
      update(newConfig) {
        instance.data = newConfig.data;
        Object.assign(instance.options, newConfig.options);
        instance.update();
      },
      destroy() {
        instance.destroy();
      }
    };
  }
</script>

{#if type === 'number'}
  <div class="item" style="width: {size}px; height: {size}px;">
    <strong>{centerText?.value}</strong>
    <span>{centerText?.label}</span>
  </div>
{:else}
  <canvas class="item" width={size} height={size} use:renderChart={{ type, data, options, centerText }}></canvas>
{/if}

<style>
  .item {
    display: inline-grid !important;
    place-content: center;
    text-align: center;
    vertical-align: top;
    font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
  }
  strong { font-size: 48px; color: #111827; line-height: 1.1; }
  span { font-size: 13px; color: #666; margin-top: 6px; }
</style>

