<script lang="ts">
    import { goto } from '$app/navigation';

    import StatNumber from "#lib/components/statistic/StatNumber.svelte";
    import DoughnutChart from "#lib/components/statistic/DoughnutChart.svelte";
    import BarChart from "#lib/components/statistic/BarChart.svelte";
    import HeatmapChart from "#lib/components/statistic/HeatmapChart.svelte";
    import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";

    interface Filters {
        date?: string;
        evaluation?: 'correct' | 'incorrect' | '';
        hour?: number;
    }

    let { data } = $props();
    let { stats, allStats, filteredAttempts } = $derived(data);
    let filters = $state<Filters>({
        date: data.filters?.date ?? null,
        evaluation: (data.filters?.evaluation as Filters['evaluation']) ?? null,
        hour: data.filters?.hour ?? null,
    });

    function applyFilters(focusQuestions = false) {
        const params = new URLSearchParams();
        if (filters.date) {
            params.set('date', filters.date);
        }
        if (filters.evaluation) {
            params.set('evaluation', filters.evaluation);
        }
        if (filters.hour) {
            params.set('hour', filters.hour.toString());
        }
        let query = params.toString();
        if (focusQuestions) {
            query += '#questions';
        }
        goto(query ? `/statistics?${query}` : '/statistics', {
            replace: true,
            refreshAll: true,
        });
    }

    function filterDay(day: string) {
        filters.date = day;
        applyFilters();
    }

    function filterEvaluation(evaluation: 'correct' | 'incorrect' | '') {
        filters.evaluation = evaluation;
        applyFilters(true);
    }
</script>

<div class="stats-page">

<div class="filter-container">
    <span><b>Filter by...</b></span>
    <div class="filter">
        <label for="date-filter">Date:</label>
        <input type="date" id="date-filter" bind:value={filters.date} onchange={applyFilters} />
        {#if filters.date}
            <button type="button" onclick={() => { filters.date = ""; applyFilters(); }}>All time</button>
        {/if}
    </div>
    <div class="filter">
        <label for="evaluation-filter">Grading result:</label>
        <select id="evaluation-filter" bind:value={filters.evaluation} onchange={applyFilters}>
            <option value="">Correct or incorrect</option>
            <option value="correct">Correct</option>
            <option value="incorrect">Incorrect</option>
        </select>
    </div>
</div>

<br/><br/>

<StatNumber
    size={100}
    value={stats.currentStreak}
    label="Day Streak"
/>

<StatNumber
    width={150}
    height={100}
    value={stats.percentageCorrect.toFixed(2) + '%'}
    label="Overall Accuracy"
/>

<h2>{filters.date ? `Questions answered on ${filters.date}` : 'Your question answers'}</h2>

<DoughnutChart
    segments={[
        { label: 'Perfectly answered questions', value: stats.questionsCorrect, colour: 'var(--nano-bg-positive-color)' },
        { label: 'Questions answered with mistakes', value: stats.questionsIncorrect, colour: 'var(--nano-bg-negative-color)' }
    ]}
    totalLabel="Questions attempted"
    onSelect={(segment) => filterEvaluation(segment.label.includes('mistakes') ? 'incorrect' : 'correct')}
/>

<DoughnutChart
    segments={[
        { label: 'Marks awarded (correct)', value: stats.marksAwarded, colour: 'var(--nano-bg-positive-color)' },
        { label: 'Marks lost (incorrect)', value: stats.marksLost, colour: 'var(--nano-bg-negative-color)' }
    ]}
    totalLabel="Marks attempted ({stats.percentageCorrect.toFixed(2)}% accuracy)"
    onSelect={(segment) => filterEvaluation(segment.label.includes('incorrect') ? 'incorrect' : 'correct')}
/>

<h2>Daily activity</h2>

<HeatmapChart
    title="Study heatmap (marks gained per day)"
    days={allStats.dailyMarks}
    formatTooltip={(d) => `${d.date}: ${d.value} marks`}
    onSelect={(d) => filterDay(d.date)}
/>

<BarChart
    title="Hourly activity & accuracy throughout the day"
    bars={stats.hourlyMarks}
    barLabel="Marks gained"
    line={stats.hourlyAccuracy}
    lineLabel="Accuracy (%)"
    lineMax={100}
    width={500}
    height={150}
    formatTooltip={(b) => `${b.label}: ${b.value} marks`}
    formatLineTooltip={(p) => `${p.label}: ${p.value}% accuracy`}
/>

<h2 id="questions">
    Questions answered
    {#if filters.evaluation} {filters.evaluation}ly {/if}
</h2>

{#each filteredAttempts as attempt}
    <AnswerFeedback answerAttempt={attempt} />
{/each}

</div>

<style>
    .stats-page {
        text-align: center;
    }

    h2 {
        margin-top: 2rem;
        font-size: 1.875rem;
    }

    h3 {
        margin-top: 1.5rem;
        font-size: 1.25rem;
    }
</style>

