import { query } from "$app/server";
import * as v from "valibot";

import { type QuestionDisplay, questionDisplayFromQuestion } from "#lib/server/question/display.ts";
import { loadQuestion, type Question } from "#lib/server/question/index.ts";

export const displayQuestion = query(
  v.string(),
  async (questionId: string): Promise<QuestionDisplay | null> => {
    const question: Question | null = await loadQuestion(questionId);
    if (question === null) {
      return null;
    }
    return questionDisplayFromQuestion(question);
  },
);
