import * as v from "valibot";
import type { PageServerLoad } from "./$types";
import { fetchQuestionHistory, fetchStatistics, fetchUserStatistics } from "#lib/api/statistics.remote"; // Adjust if your imports differ

const SearchParamsSchema = v.object({
    date: v.fallback(v.pipe(v.string(), v.nonEmpty())),
    evaluation: v.fallback(v.picklist(["correct", "incorrect", "partial"])), // Adjust allowed values if needed
    hour: v.fallback(
        v.pipe(v.string(), v.nonEmpty(), v.transform(Number), v.number(), v.integer(), v.minValue(0), v.maxValue(23))
    ),
});

export const load: PageServerLoad = async ({ url }) => {
    const { date, evaluation, hour } = v.parse(
        SearchParamsSchema,
        Object.fromEntries(url.searchParams)
    ),

     stats = date
        ? await fetchStatistics({ endDate: date, startDate: date })
        : await fetchUserStatistics(),
     allStats = await fetchUserStatistics(),

     filteredAttempts = await fetchQuestionHistory({
        startDate: date,
        endDate: date,
        evaluation,
        // Hour,
    });

    return {
        allStats,
        filteredAttempts,
        filters: {
            date,
            evaluation,
            hour,
        },
        stats,
    };
};
