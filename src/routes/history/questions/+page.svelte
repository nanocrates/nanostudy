<script lang="ts">
    let { data } = $props();

    let filters = $state(data.filters);

    import { goto } from '$app/navigation';

    import AnswerFeedback from "#lib/components/feedback/AnswerFeedback.svelte";
    import MathsRenderer from "#lib/components/renderer/MathsRenderer.svelte";
    import DoughnutChart from "#lib/components/statistic/DoughnutChart.svelte";

    $effect(() => {
        const params = new URLSearchParams();
        if (filters.date) {
            params.set('date', filters.date);
        }
        if (filters.evaluation) {
            params.set('evaluation', filters.evaluation);
        }

        goto(`/history/questions?${params.toString()}`, { replaceState: true });
    });

</script>

<h2>Questions answered on {filters.date}</h2>

<DoughnutChart
    segments={[
        { label: 'Perfectly answered questions', value: data.questionsCorrect, colour: '#22c55e' },
        { label: 'Questions answerd with mistakes', value: data.questionsIncorrect, colour: '#ef4444' }
    ]}
    totalLabel="Questions attempted"
/>

<DoughnutChart
    segments={[
        { label: 'Marks awarded (correct)', value: data.marksAwarded, colour: '#22c55e' },
        { label: 'Marks lost (incorrect)', value: data.marksLost, colour: '#ef4444' }
    ]}
    totalLabel="Marks attempted ({data.percentageCorrect.toFixed(2)}% accuracy)"
/>

<h3>Questions answered</h3>

<div class="filter-container">
    <h4>Filter questions</h4>
    <div class="filter">
        <label for="date-filter">Date:</label>
        <input type="date" id="date-filter" bind:value={filters.date} />
    </div>
    <div class="filter">
        <label for="evaluation-filter">Grading result:</label>
        <select id="evaluation-filter" bind:value={filters.evaluation}>
            <option value="" selected>All</option>
            <option value="correct">Correct</option>
            <option value="incorrect">Incorrect</option>
        </select>
    </div>

</div>
<br/>

<MathsRenderer>
    {#each data.filteredAttempts as attempt}
        <AnswerFeedback answerAttempt={attempt} />
    {/each}
</MathsRenderer>
