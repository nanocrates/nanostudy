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
        stats.questionsAnswered = await db.execute(sql`SELECT COUNT(*) FROM ${test_question_logs} WHERE ${test_question_logs.user_id} = ${user.id}`)[0];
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
        if (!user) return; // Silently fail to log if the user isn't logged in.
        db.execute(sql`INSERT INTO ${test_question_logs} (user_id, question_id, marks, max_marks) VALUES (${user.id, questionId, marks, maxMarks})`);
    }
)
