import { UserStatistics } from "#lib/user/statistics.ts"
import { query } from "$app/server"
import { db } from '#lib/server/db';
import { sql } from 'drizzle-orm';
import * as v from 'valibot';
import { test_question_logs } from "#lib/server/db/schema.ts";
import { getUser, requireLogin } from "#lib/server/auth.ts";

export const fetchUserStatistics = query(
    async (): Promise<UserStatistics> => {
        const user = requireLogin();
        let stats = new UserStatistics();

        const firstDate = (await db.execute<{ first_day: string | null }>(sql`
            SELECT MIN((date AT TIME ZONE 'UTC')::date)::text AS first_day
            FROM test_logs
            WHERE user_id = ${user.id}
        `))[0]?.first_day ?? null;

        const lastDate = new Date(Date.now()).toISOString().split('T')[0];

        stats.questionsAnswered = (await db.execute<{ count: number }>(sql`
            SELECT COUNT(*) AS count
            FROM ${test_question_logs}
            WHERE ${test_question_logs.user_id} = ${user.id}
        `))[0].count;

        stats.questionsCorrect = (await db.execute<{ count: number }>(sql`
            SELECT COUNT(*) AS count
            FROM ${test_question_logs}
            WHERE ${test_question_logs.user_id} = ${user.id} AND ${test_question_logs.marks} = ${test_question_logs.max_marks}
        `))[0].count;
          
        stats.questionsIncorrect = (await db.execute<{ count: number }>(sql`
            SELECT COUNT(*) AS count
            FROM ${test_question_logs}
            WHERE ${test_question_logs.user_id} = ${user.id} AND ${test_question_logs.marks} <> ${test_question_logs.max_marks}
        `))[0].count;

        const maxMarks = (await db.execute<{ sum: number }>(sql`
            SELECT SUM(${test_question_logs.max_marks}) AS sum
            FROM ${test_question_logs}
            WHERE ${test_question_logs.user_id} = ${user.id}
        `))[0].sum;

        const awardedMarks = (await db.execute<{ sum: number }>(sql`
            SELECT SUM(${test_question_logs.marks}) AS sum
            FROM ${test_question_logs}
            WHERE ${test_question_logs.user_id} = ${user.id}
        `))[0].sum;

        stats.marksAnswered = maxMarks;
        stats.marksAwarded = awardedMarks;
        stats.marksLost = maxMarks - awardedMarks;
        
        stats.currentStreak = (await db.execute<{ streak: number }>(sql`
            SELECT COUNT(*)::int AS streak
            FROM generate_series(0, 3650) AS days_ago
            WHERE EXISTS (
                SELECT 1
                FROM test_logs
                WHERE user_id = ${user.id}
                AND (date AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date - days_ago
            )
            AND days_ago < COALESCE((
                SELECT MIN(missing_day)
                FROM generate_series(0, 3650) AS missing_day
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM test_logs
                    WHERE user_id = ${user.id}
                    AND (date AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date - missing_day
                )
            ), 3651)
        `))[0]?.streak ?? 0;

        stats.longestStreak = (await db.execute<{ streak: number }>(sql`
            SELECT COALESCE(MAX(days_in_a_row), 0)::int AS streak
            FROM (
                SELECT COUNT(*) AS days_in_a_row
                FROM (
                    SELECT DISTINCT
                    (date AT TIME ZONE 'UTC')::date AS day,
                    (date AT TIME ZONE 'UTC')::date - (DENSE_RANK() OVER (ORDER BY (date AT TIME ZONE 'UTC')::date))::int AS group_id
                    FROM test_logs
                    WHERE user_id = ${user.id}
                ) grouped_days
                GROUP BY group_id
            ) streak_counts
        `))[0]?.streak ?? 0;

        stats.dailyMarks = await db.execute<{ date: string; marks: number }>(sql`
            SELECT
            d::date::text AS date,
            COALESCE(SUM(t.marks), 0)::int AS marks
            FROM generate_series(
                (SELECT MIN((date AT TIME ZONE 'UTC')::date) FROM test_logs WHERE user_id = ${user.id}),
                    (SELECT MAX((date AT TIME ZONE 'UTC')::date) FROM test_logs WHERE user_id = ${user.id}),
                    '1 day'::interval
            ) AS d
            LEFT JOIN test_logs t
            ON t.user_id = ${user.id} AND (t.date AT TIME ZONE 'UTC')::date = d::date
            GROUP BY d
            ORDER BY d
        `);

        stats.hourlyMarks = await db.execute<{ hour: string; marks: number }>(sql`
            SELECT LPAD(h::text, 2, '0') || ':00-' || LPAD(((h + 1) % 24)::text, 2, '0') || ':00' AS hour,
            COALESCE(SUM(t.marks), 0)::int AS marks
            FROM generate_series(0, 23) AS h
            LEFT JOIN test_logs t
            ON t.user_id = ${user.id}
            AND EXTRACT(HOUR FROM (t.date AT TIME ZONE 'UTC'))::int = h
            GROUP BY h
            ORDER BY h
        `);

        return stats;
    }
)

export const logTestQuestion = query(
    v.object({
        questionId: v.string(),
        marks: v.number(),
        maxMarks: v.number(),
    }),
    async ({ questionId, marks, maxMarks }) => {
        const user = getUser();
        console.log("User: ", user);
        if (!user) return; // Silently fail to log if the user isn't logged in.

        await db.execute(sql`
            INSERT INTO ${test_question_logs}
            (${sql.raw(test_question_logs.user_id.name)}, ${sql.raw(test_question_logs.question_id.name)}, ${sql.raw(test_question_logs.marks.name)}, ${sql.raw(test_question_logs.max_marks.name)})
            VALUES (${user.id}, ${questionId}, ${marks}, ${maxMarks})
        `);
    }
)
