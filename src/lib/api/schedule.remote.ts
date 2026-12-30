import { query } from "$app/server";
import { getDueQuestions } from "#lib/server/schedule/review.ts";
import type { StudySchedule } from "#lib/types/schedule.ts";
import {requireLogin} from "#lib/server/auth/token.ts";

export const getReviewSchedule = query(async (): Promise<StudySchedule> => {
    const userId = requireLogin()?.id;
    if (!userId) {
        throw new Error("User not logged in");
    }
    return await getDueQuestions(userId);
});
