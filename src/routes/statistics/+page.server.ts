import type { PageServerLoad } from './$types';
import { fetchQuestionHistory, fetchStatistics, fetchUserStatistics } from '#lib/api/statistics.remote.ts';

export const load: PageServerLoad = async ({ url }) => {
    const date = url.searchParams.get('date') || null;
    const evaluation = url.searchParams.get('evaluation') || "";

    const stats = date
        ? await fetchStatistics({ startDate: date, endDate: date })
        : await fetchUserStatistics();
    const allStats = await fetchUserStatistics();
    
    const filteredAttempts = await fetchQuestionHistory({
        startDate: date,
        endDate: date,
        evaluation: evaluation || null,
    });

    return {
        filters: {
            date: date ?? "",
            evaluation,
        },
        stats,
        allStats,
        filteredAttempts,
    };
};
