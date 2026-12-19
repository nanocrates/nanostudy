import { query } from "$app/server"
import { db } from '#lib/server/db';
import { SQL, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { test_question_logs } from "#lib/server/db/schema.ts";
import { requireLogin } from "#lib/server/auth.ts";
import { QuestionAttempt } from "#lib/types/question";
import { Question } from "../types/question";

export const fetchQuestionHistory = query(
    v.object({
        date: v.nullable(v.string()),
        evaluation: v.nullable(v.string()),
    }),
    async ({ date, evaluation }): Promise<QuestionAttempt[]> => {
        const user = requireLogin();

        const conditions: SQL[] = [
            sql`${test_question_logs.user_id} = ${user.id}`,
        ];

        if (date) {
            conditions.push(sql`(date AT TIME ZONE 'UTC')::date = ${date}`);
        }
        if (evaluation == "correct") {
            conditions.push(sql`${test_question_logs.marks} = ${test_question_logs.max_marks}`);
        } else if (evaluation == "incorrect") {
            conditions.push(sql`${test_question_logs.marks} <> ${test_question_logs.max_marks}`);
        }

        const data = await db.execute<{ question_id: string; marks: number; max_marks: number }>(sql`
            SELECT ${test_question_logs.question_id}, ${test_question_logs.marks}, ${test_question_logs.max_marks}, ${test_question_logs.answer_attempt}, ${test_question_logs.steps}
            FROM ${test_question_logs}
            WHERE ${sql.join(conditions, sql` AND `)}
        `);
        const attempts = await Promise.all(data.map(async (d) => new QuestionAttempt(
            await Question.load(d.question_id),
            d.marks,
            d.answer_attempt, d.steps,
        )));
        return attempts;
    }
)

