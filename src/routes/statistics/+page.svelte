<script lang="ts">
    let { data } = $props();
    import { UserStatistics } from "#lib/user/statistics"
    const stats = await UserStatistics.load();

    import StatisticChart from "#lib/components/StatisticChart.svelte";
</script>

<StatisticChart type="number" size={100} centerText={{ value: stats.currentStreak, label: 'Day Streak' }} />

<StatisticChart type="number" size={100} centerText={{ value: stats.longestStreak, label: 'Longest Streak' }} />

<br />

<h2>Questions and marks</h2>

<StatisticChart type="doughnut" data={{
        labels: ["Questions answered correctly", "Questions answered incorrectly"],
        datasets: [{ data: [stats.questionsCorrect, stats.questionsIncorrect] }]
    }}
    options={{ cutout: "75%" }}
    centerText={{ value: stats.questionsAnswered, label: "Questions answered" }}
/>

<StatisticChart type="doughnut" data={{
        labels: ["Marks awarded", "Marks lost"],
        datasets: [{ data: [stats.marksAwarded, stats.marksLost] }]
    }}
    options={{ cutout: "75%" }}
    centerText={{ value: stats.marksAnswered, label: "Marks attempted" }}
/>

<StatisticChart type="bar" data={{
        labels: stats.hourlyMarksBar().labels,
        datasets: [{ data: stats.hourlyMarksBar().data }]
    }}
    options={{ scales: { y: { beginAtZero: true } } }}
/>
