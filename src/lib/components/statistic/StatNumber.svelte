<script lang="ts">
    import ChartFrame from './ChartFrame.svelte';

    let {
        value,
        label,
        title,
        size = 250,
        width = size,
        height = size
    }: {
        value: string | number;
        label: string;
        title?: string;
        size?: number;
        width?: number;
        height?: number;
    } = $props();
</script>

<ChartFrame {title}>
    <div class="stat" style="width: {width}px; height: {height}px;">
        <strong>{value}</strong>
        <span>{label}</span>
    </div>
</ChartFrame>

<style>
    .stat {
        display: grid;
        place-content: center;
        text-align: center;
    }
    strong {
        font-size: 48px;
        line-height: 1.1;
    }
    span {
        font-size: 13px;
        color: #6b7280;
        margin-top: 6px;
    }
</style>
