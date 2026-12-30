import type { PageServerLoad } from "./$types";
import { getReviewSchedule } from "#lib/api/schedule.remote.ts";
import {requireLogin} from "#lib/server/auth/token.ts";

export const load: PageServerLoad = async () => {
    const user = requireLogin();
    const reviewSchedule = await getReviewSchedule();

    return {
        user,
        reviewSchedule,
    };
};
