import { type AnyColumn, sql } from "drizzle-orm";

import { MathsQuestionTemplate } from "#lib/generator/index.ts";
import { db } from "#lib/server/db/index.ts";
import { maths_questions } from "#lib/server/db/schema";
import { Question } from "#lib/server/question/index.ts";
import { QuestionAttempt } from "#lib/server/question/index.ts";

export const col = (c: AnyColumn) => sql.identifier(c.name);

export const fetchMathsQuestionTemplateById = async ({
  questionId,
}: {
  questionId: string;
}): Promise<MathsQuestionTemplate | null> => {
  const [data] = await db.execute<typeof maths_questions.$inferSelect>(sql`
        SELECT *
        FROM ${maths_questions}
        WHERE ${maths_questions.id} = ${questionId}
    `);
  if (!data) {
    return;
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
};

const parseJsonQuestionAttempt = async (questionAttempt: string): Promise<QuestionAttempt> => {
  const parsed = JSON.parse(questionAttempt),
    question = await Question.load(parsed.question_id);
  if (!question) {
    throw new Error("Question not found");
  }
  const attempt = new QuestionAttempt(question, parsed.marksAwarded, parsed.studentAnswer);
  if (parsed.steps && parsed.steps.length > 0) {
    attempt.steps = await Promise.all(
      parsed.steps.map(async (step: any) => parseJsonQuestionAttempt(JSON.stringify(step))),
    );
  }
  return attempt;
};

export const readQuestionAttemptRow = async (row: {
  question_id: string;
  marks: number;
  max_marks: number;
  answer_attempt: any;
  steps: any;
}): Promise<QuestionAttempt | null> => {
  let steps: QuestionAttempt[] | undefined;
  if (row.steps && row.steps.length > 0) {
    steps = await Promise.all(
      row.steps.map(async (step: any) => parseJsonQuestionAttempt(JSON.stringify(step))),
    );
  }
  return new QuestionAttempt(
    await Question.load(row.question_id),
    row.marks,
    row.answer_attempt,
    steps,
  );
};
