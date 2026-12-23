import { QuestionSchedule, StudySchedule } from "#lib/types/schedule.ts";
import { sql } from "drizzle-orm";
import { db } from "../db";
import { review_schedule } from "../db/schema";
import type { ScheduleStatus, State } from "ts-fsrs";
import { getNow } from "#lib/common/clock.ts";

const readReviewScheduleRow = async (
    data: typeof review_schedule.$inferSelect,
): Promise<QuestionSchedule> => {
    return new QuestionSchedule(
        data.question_id,
        new Date(data.due),
        data.last_review_at ? new Date(data.last_review_at) : null,
        data.stability,
        data.stability_fast,
        data.difficulty,
        data.scheduled_days,
        data.learning_step,
        data.reps,
        data.lapses,
        data.state as State,
        data.schedule_status as ScheduleStatus,
    );
};

export const getDueQuestions = async (
    userId: number,
): Promise<StudySchedule> => {
    const cutoff = getEndOfStudyDay();
    console.log(cutoff.toISOString());
    const data = await db.execute<typeof review_schedule.$inferSelect>(sql`
        SELECT *
        FROM ${review_schedule}
        WHERE ${review_schedule.user_id} = ${userId}
            AND ${review_schedule.due} <= ${cutoff.toISOString()}
        ORDER BY ${review_schedule.due} ASC
    `);
    const dueQuestions = await Promise.all(data.map(readReviewScheduleRow));
    return new StudySchedule(dueQuestions);
};

/**
 * Return the end of the current study day.
 * This is defined as the next occurence of 4am in the user's local timezone (4am because some students may study late at night - we should consider late evening (past midnight) as part of the previous study day).
 * If the current time is before 4am, return 4am today. If the current time is after 4am, return 4am tomorrow.
 * This is used to determine which questions are due for review today. Any cards scheduled to be reviewed **before** the next 4am are considered due for review today.
 *
 * @returns The Date for the end of the current study day (next 4am).
 */
const getEndOfStudyDay = (): Date => {
    const cutoff = getNow();
    if (cutoff.getHours() >= 4) {
        cutoff.setDate(cutoff.getDate() + 1);
    }
    cutoff.setHours(4, 0, 0, 0);
    return cutoff;
};
