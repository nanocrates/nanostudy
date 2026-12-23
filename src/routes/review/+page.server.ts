import type { PageServerLoad } from "./$types";
import { requireLogin } from "#lib/server/auth.ts";
import { getReviewSchedule } from "#lib/api/schedule.remote.ts";

export const load: PageServerLoad = async () => {
    const user = requireLogin();    
    const reviewSchedule = await getReviewSchedule();
    console.log(reviewSchedule);

    return {
        user,
        reviewSchedule,
    };
};
