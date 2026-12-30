import { query } from "$app/server";
import { db } from "#lib/server/db";
import {
    basic_questions,
    cloze_questions,
    maths_questions,
    multistep_question_parts,
    multistep_questions,
} from "#lib/server/db/schema";
import type {
    MathsQuestion} from "#lib/types/question";
import {
    BasicQuestion,
    MultistepQuestion,
    Question
} from "#lib/types/question";
import { sql } from "drizzle-orm";
import * as v from "valibot";
import { error } from "@sveltejs/kit";
import { BasicAnswer } from "#lib/types/question";
import { MathsQuestionTemplate } from "#lib/generator";
import { fetchMultimathsQuestionByIdHandle } from "#lib/server/db/query";
import { ClozeAnswer, ClozeQuestion } from "#lib/types/question/cloze";

export const fetchBasicQuestionById = query(
    v.object({
        questionId: v.string(),
    }),
    async ({ questionId }): Promise<BasicQuestion | null> => {
        const basicQuestionData = await db.execute<
            typeof basic_questions.$inferSelect
        >(sql`
            SELECT *
            FROM ${basic_questions}
            WHERE ${basic_questions.id} = ${questionId}
        `),
         bq = basicQuestionData[0];
        if (!bq) {
            return ;
        }

        return new BasicQuestion(
            bq.id,
            bq.prompt,
            bq.marks,
            new BasicAnswer(bq.answers, bq.hint, bq.explanation),
        );
    },
);

export const fetchClozeQuestionById = query(
    v.object({
        questionId: v.string(),
    }),
    async ({ questionId }): Promise<ClozeQuestion | null> => {
        const clozeQuestionData = await db.execute<
            typeof cloze_questions.$inferSelect
        >(sql`
            SELECT *
            FROM ${cloze_questions}
            WHERE ${cloze_questions.id} = ${questionId}
        `),
         bq = clozeQuestionData[0];
        if (!bq) {
            return ;
        }

        return new ClozeQuestion(
            bq.id,
            bq.prompt,
            new ClozeAnswer(bq.answers, bq.hint, bq.explanation),
        );
    },
);

export const fetchMultistepQuestionById = query(
    v.object({
        questionId: v.string(),
    }),
    async ({ questionId }): Promise<MultistepQuestion | null> => {
        const multiStepData = await db.execute<
            typeof multistep_questions.$inferSelect
        >(sql`
            SELECT *
            FROM ${multistep_questions}
            WHERE ${multistep_questions.id} = ${questionId}
        `),
         ms = multiStepData[0];
        if (!ms) {
            return ;
        }

        const partsData = await db.execute<
            typeof multistep_question_parts.$inferSelect
        >(sql`
            SELECT *
            FROM ${multistep_question_parts}
            WHERE ${multistep_question_parts.multistep_id} = ${questionId}
            ORDER BY ${multistep_question_parts.index} ASC
        `),

         stepQuestions = await Promise.all(
            partsData.map(
                       async (part: typeof multistep_question_parts.$inferSelect) =>
                    Question.load(part.part_question_id),
            ),
        ),

         steps = stepQuestions.filter((q): q is Question => q !== null);

        return new MultistepQuestion(ms.id, ms.prompt, steps);
    },
);

export const fetchMathsQuestionTemplateById = query(
    v.object({
        questionId: v.string(),
    }),
    async ({ questionId }): Promise<MathsQuestionTemplate | null> => {
        const [data] = await db.execute<
            typeof maths_questions.$inferSelect
        >(sql`
            SELECT *
            FROM ${maths_questions}
            WHERE ${maths_questions.id} = ${questionId}
        `);
        if (!data) {
            return ;
        }

        const question = new MathsQuestionTemplate(
            data.id,
            data.prompt,
            data.marks,
            data.constrained,
            data.derived,
            data.constraints,
            data.answers,
            data.hint,
            data.explanation,
            data.marking_type ?? "cas",
        );
        return question;
    },
);

export const fetchMathsQuestionById = query(
    v.object({
        questionId: v.string(),
    }),
    async ({ questionId }): Promise<MathsQuestion | null> => {
        const template = await fetchMathsQuestionTemplateById({ questionId });
        if (!template) {
            return ;
        }
        return template.generate();
    },
);

export const fetchMultimathsQuestionById = query(
    v.object({
        generatedVariables: v.optional(
            v.array(
                v.object({
                    name: v.string(),
                    value: v.string(),
                }),
            ),
        ),
        questionId: v.string(),
    }),
    fetchMultimathsQuestionByIdHandle,
);

export const getQuestion = query(
    v.object({
        questionId: v.string(),
    }),
    async ({ questionId }): Promise<Question> => {
        const question = await Question.load(questionId);

        if (!question) {
            throw error(404, "Question not found");
        }

        return question;
    },
);
