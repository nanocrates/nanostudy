import { query } from "$app/server";
import * as v from "valibot";

import { loadQuestion, type Question } from "#lib/server/question/index.ts";
import { type QuestionPreview, questionPreviewFromQuestion } from "#lib/server/question/preview.ts";

export const previewQuestion = query(
  v.string(),
  async (questionId: string): Promise<QuestionPreview | null> => {
    const question: Question | null = await loadQuestion(questionId);
    if (question === null) {
      return null;
    }
    return questionPreviewFromQuestion(question);
  },
);
