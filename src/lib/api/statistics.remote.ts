import { UserStatistics } from "#lib/user/statistics.ts";
import { query } from "$app/server";
import { db } from "#lib/server/db";
import { sql, type SQL } from "drizzle-orm";
import * as v from "valibot";
import { test_logs, test_question_logs } from "#lib/server/db/schema.ts";
import { QuestionAttempt } from "#lib/types/question";
import { TestAttempt } from "#lib/types/question/answer.ts";
import { readQuestionAttemptRow } from "#lib/server/db/query.ts";
import { recordQuestionReview } from "#lib/server/schedule/record.ts";
import { getNow } from "#lib/common/clock.ts";
import {getUser, requireLogin} from "#lib/server/auth/token.ts";

export type StatisticsFilter = {
    startDate?: string | null;
    endDate?: string | null;
    evaluation?: string | null;
    hour?: number | null; // e.g. 00 for 00:00-01:00, 23 for 23:00-00:00, etc. second bound is exclusive
};

const filterSchema = v.object({
    startDate: v.optional(v.nullable(v.string())),
    endDate: v.optional(v.nullable(v.string())),
    evaluation: v.optional(v.nullable(v.string())),
});

function buildConditions(
    userId: number,
    table: typeof test_logs | typeof test_question_logs,
    filter: StatisticsFilter,
): SQL {
    const conditions: SQL[] = [sql`${table.user_id} = ${userId}`];

    if (filter.startDate) {
        conditions.push(
            sql`(${table.date} AT TIME ZONE 'UTC')::date >= ${filter.startDate}::date`,
        );
    }

    if (filter.endDate) {
        conditions.push(
            sql`(${table.date} AT TIME ZONE 'UTC')::date <= ${filter.endDate}::date`,
        );
    }

    if (filter.hour) {
        const nextHour = (filter.hour + 1) % 24;
        conditions.push(
            sql`(${table.date} AT TIME ZONE 'UTC')::time >= ${filter.hour}:00:00`,
        );
        conditions.push(
            sql`(${table.date} AT TIME ZONE 'UTC')::time < ${nextHour}:00:00`,
        );
    }
    console.log("filter", filter);

    if (table === test_question_logs) {
        if (filter.evaluation === "correct") {
            conditions.push(
                sql`${test_question_logs.marks} = ${test_question_logs.max_marks}`,
            );
        } else if (filter.evaluation === "incorrect") {
            conditions.push(
                sql`${test_question_logs.marks} <> ${test_question_logs.max_marks}`,
            );
        }
    }

    return sql.join(conditions, sql` AND `);
}

export const fetchStatistics = query(
    filterSchema,
    async (filter: StatisticsFilter): Promise<UserStatistics> => {
        const user = requireLogin();
        const stats = new UserStatistics();
        const qWhere = buildConditions(user.id, test_question_logs, filter);
        const tWhere = buildConditions(user.id, test_logs, filter);

        stats.questionsAnswered = (
            await db.execute<{ count: number }>(sql`
            SELECT COUNT(*)::int AS count
            FROM ${test_question_logs}
            WHERE ${qWhere}
        `)
        )[0].count;

        stats.questionsCorrect = (
            await db.execute<{ count: number }>(sql`
            SELECT COUNT(*)::int AS count
            FROM ${test_question_logs}
            WHERE ${qWhere} AND ${test_question_logs.marks} = ${test_question_logs.max_marks}
        `)
        )[0].count;

        stats.questionsIncorrect = (
            await db.execute<{ count: number }>(sql`
            SELECT COUNT(*)::int AS count
            FROM ${test_question_logs}
            WHERE ${qWhere} AND ${test_question_logs.marks} <> ${test_question_logs.max_marks}
        `)
        )[0].count;

        const maxMarks = (
            await db.execute<{ sum: number }>(sql`
            SELECT COALESCE(SUM(${test_question_logs.max_marks}), 0)::int AS sum
            FROM ${test_question_logs}
            WHERE ${qWhere}
        `)
        )[0].sum;

        const awardedMarks = (
            await db.execute<{ sum: number }>(sql`
            SELECT COALESCE(SUM(${test_question_logs.marks}), 0)::int AS sum
            FROM ${test_question_logs}
            WHERE ${qWhere}
        `)
        )[0].sum;

        stats.marksAnswered = maxMarks;
        stats.marksAwarded = awardedMarks;
        stats.marksLost = maxMarks - awardedMarks;
        stats.percentageCorrect =
            maxMarks > 0 ? (awardedMarks / maxMarks) * 100 : 0;

        stats.currentStreak =
            (
                await db.execute<{ streak: number }>(sql`
            SELECT COUNT(*)::int AS streak
            FROM generate_series(0, 3650) AS days_ago
            WHERE EXISTS (
                SELECT 1
                FROM ${test_logs}
                WHERE ${tWhere}
                AND (date AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date - days_ago
            )
            AND days_ago < COALESCE((
                SELECT MIN(missing_day)
                FROM generate_series(0, 3650) AS missing_day
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM ${test_logs}
                    WHERE ${tWhere}
                    AND (date AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date - missing_day
                )
            ), 3651)
        `)
            )[0]?.streak ?? 0;

        stats.longestStreak =
            (
                await db.execute<{ streak: number }>(sql`
            SELECT COALESCE(MAX(days_in_a_row), 0)::int AS streak
            FROM (
                SELECT COUNT(*) AS days_in_a_row
                FROM (
                    SELECT DISTINCT
                    (date AT TIME ZONE 'UTC')::date AS day,
                    (date AT TIME ZONE 'UTC')::date - (DENSE_RANK() OVER (ORDER BY (date AT TIME ZONE 'UTC')::date))::int AS group_id
                    FROM ${test_logs}
                    WHERE ${tWhere}
                ) grouped_days
                GROUP BY group_id
            ) streak_counts
        `)
            )[0]?.streak ?? 0;

        const startDateExpr = filter.startDate
            ? sql`${filter.startDate}::date`
            : sql`(SELECT MIN((date AT TIME ZONE 'UTC')::date) FROM ${test_question_logs} WHERE ${qWhere})`;
        const endDateExpr = filter.endDate
            ? sql`${filter.endDate}::date`
            : sql`(SELECT MAX((date AT TIME ZONE 'UTC')::date) FROM ${test_question_logs} WHERE ${qWhere})`;

        stats.dailyMarks = await db.execute<{
            date: string;
            value: number;
        }>(sql`
            SELECT d::date::text AS date,
            COALESCE(SUM(${test_question_logs.marks}), 0)::int AS value
            FROM generate_series(${startDateExpr}, ${endDateExpr}, '1 day'::interval) AS d
            LEFT JOIN ${test_question_logs}
            ON ${qWhere} AND (${test_question_logs.date} AT TIME ZONE 'UTC')::date = d::date
            GROUP BY d
            ORDER BY d
        `);

        stats.dailyAccuracy = await db.execute<{
            date: string;
            value: number | null;
        }>(sql`
            SELECT d::date::text AS date,
            CASE
                WHEN COALESCE(SUM(${test_question_logs.max_marks}), 0) = 0 THEN NULL
                ELSE ROUND((SUM(${test_question_logs.marks})::numeric / SUM(${test_question_logs.max_marks})::numeric) * 100, 1)::float
            END AS value
            FROM generate_series(${startDateExpr}, ${endDateExpr}, '1 day'::interval) AS d
            LEFT JOIN ${test_question_logs}
            ON ${qWhere} AND (${test_question_logs.date} AT TIME ZONE 'UTC')::date = d::date
            GROUP BY d
            ORDER BY d
        `);

        stats.hourlyMarks = await db.execute<{
            label: string;
            value: number;
        }>(sql`
            SELECT LPAD(h::text, 2, '0') || ':00-' || LPAD(((h + 1) % 24)::text, 2, '0') || ':00' AS label,
            COALESCE(SUM(${test_question_logs.marks}), 0)::int AS value
            FROM generate_series(0, 23) AS h
            LEFT JOIN ${test_question_logs}
            ON ${qWhere}
            AND EXTRACT(HOUR FROM (${test_question_logs.date} AT TIME ZONE 'UTC'))::int = h
            GROUP BY h
            ORDER BY h
        `);

        stats.hourlyAccuracy = await db.execute<{
            label: string;
            value: number | null;
        }>(sql`
            SELECT LPAD(h::text, 2, '0') || ':00-' || LPAD(((h + 1) % 24)::text, 2, '0') || ':00' AS label,
            CASE
            WHEN COALESCE(SUM(${test_question_logs.max_marks}), 0) = 0 THEN NULL
            ELSE ROUND((SUM(${test_question_logs.marks})::numeric / SUM(${test_question_logs.max_marks})::numeric) * 100, 1)::float
            END AS value
            FROM generate_series(0, 23) AS h
            LEFT JOIN ${test_question_logs}
            ON ${qWhere}
            AND EXTRACT(HOUR FROM (${test_question_logs.date} AT TIME ZONE 'UTC'))::int = h
            GROUP BY h
            ORDER BY h
        `);

        return stats;
    },
);

export const fetchUserStatistics = query(async (): Promise<UserStatistics> => {
    const user = requireLogin();

    const firstDate =
        (
            await db.execute<{ first_day: string | null }>(sql`
            SELECT MIN((date AT TIME ZONE 'UTC')::date)::text AS first_day
            FROM ${test_question_logs}
            WHERE user_id = ${user.id}
        `)
        )[0]?.first_day ?? null;

    const lastDate = getNow().toISOString().split("T")[0];

    return fetchStatistics({ startDate: firstDate, endDate: lastDate });
});

export const fetchQuestionHistory = query(
    filterSchema,
    async (filter: StatisticsFilter): Promise<QuestionAttempt[]> => {
        const user = requireLogin();
        const where = buildConditions(user.id, test_question_logs, filter);

        const rows = await db.execute<{
            question_id: string;
            marks: number;
            max_marks: number;
            answer_attempt: any;
            steps: any;
        }>(sql`
            SELECT ${test_question_logs.question_id}, ${test_question_logs.marks}, ${test_question_logs.max_marks}, ${test_question_logs.answer_attempt}, ${test_question_logs.steps}
            FROM ${test_question_logs}
            WHERE ${where}
            ORDER BY ${test_question_logs.date} DESC
            LIMIT 50
        `);

        return await Promise.all(rows.map(readQuestionAttemptRow));
    },
);

export const logTestQuestion = query(
    v.object({
        attempt: v.instance(QuestionAttempt),
    }),
    async ({ attempt }: { attempt: QuestionAttempt }) => {
        const user = getUser();
        if (!user) return;

        await recordQuestionReview(user.id, attempt);

        let steps = attempt.steps?.map((step: QuestionAttempt) => ({
            question_id: step.question.id,
            marks: step.marksAwarded,
            max_marks: step.question.marks,
            answer_attempt: step.studentAnswer ?? null,
        }));
        if (!steps) steps = null;

        await db.execute(sql`
            INSERT INTO ${test_question_logs}
            (
                ${sql.raw(test_question_logs.user_id.name)},
                ${sql.raw(test_question_logs.question_id.name)},
                ${sql.raw(test_question_logs.marks.name)},
                ${sql.raw(test_question_logs.max_marks.name)},
                ${sql.raw(test_question_logs.answer_attempt.name)},
                ${sql.raw(test_question_logs.steps.name)}
            )
            VALUES
            (
                ${user.id},
                ${attempt.question.id},
                ${attempt.marksAwarded},
                ${attempt.question.marks},
                ${attempt.studentAnswer ?? null},
                ${steps ? sql`${JSON.stringify(steps)}::jsonb` : null}
            )
        `);
    },
);

// TODO TOMORROW: TEST LOG TYPES AND THINGS.

export const logTest = query(
    v.object({
        attempt: v.instance(TestAttempt),
    }),
    async ({ attempt }: { attempt: TestAttempt }) => {
        const user = getUser();
        if (!user) return;

        await db.execute(sql`
            INSERT INTO ${test_logs}
            (
                ${sql.raw(test_logs.user_id.name)},
                ${sql.raw(test_logs.lesson_id.name)},
                ${sql.raw(test_logs.marks.name)},
                ${sql.raw(test_logs.max_marks.name)}
            )
            VALUES
            (
                ${user.id},
                ${attempt.lessonId},
                ${attempt.marksAwarded},
                ${attempt.maxMarks}
            )
        `);
    },
);
