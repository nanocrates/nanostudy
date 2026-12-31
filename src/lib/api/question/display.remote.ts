import { query } from "$app/server";
import * as v from "valibot";

import { questionDisplayFromQuestion } from "#lib/server/question/display.ts";
import { loadQuestion } from "#lib/server/question/index.ts";
import { type Question } from "#lib/server/question/index.ts";

export interface QuestionDisplay {
  type: string;
  prompt: string;
  marks: number;
  hint: string | null;
  steps?: QuestionDisplay[] | undefined;
}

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
