import * as v from "valibot";
import type { PageServerLoad } from "./$types";
import { fetchQuestionHistory, fetchStatistics, fetchUserStatistics } from "#lib/api/statistics.remote"; // adjust if your imports differ

const SearchParamsSchema = v.object({
    date: v.fallback(v.pipe(v.string(), v.nonEmpty()), null),
    evaluation: v.fallback(v.picklist(["correct", "incorrect", "partial"]), null), // adjust allowed values if needed
    hour: v.fallback(
        v.pipe(v.string(), v.nonEmpty(), v.transform(Number), v.number(), v.integer(), v.minValue(0), v.maxValue(23)),
        null
    ),
});

export const load: PageServerLoad = async ({ url }) => {
    const { date, evaluation, hour } = v.parse(
        SearchParamsSchema,
        Object.fromEntries(url.searchParams)
    );

    const stats = date
        ? await fetchStatistics({ startDate: date, endDate: date })
        : await fetchUserStatistics();
    const allStats = await fetchUserStatistics();

    const filteredAttempts = await fetchQuestionHistory({
        startDate: date,
        endDate: date,
        evaluation,
        // hour,
    });

    return {
        filters: {
            date,
            evaluation,
            hour,
        },
        stats,
        allStats,
        filteredAttempts,
    };
};
