<script lang="ts">
    let { data } = $props();
    import { UserStatistics } from "#lib/user/statistics"
    const stats = await UserStatistics.load();
    $inspect(stats);

    import BigNumberStatisticCard from "#lib/components/statistic/BigNumberStatisticCard.svelte";
</script>

<BigNumberStatisticCard label="questions answered" value={stats.questionsAnswered} />

