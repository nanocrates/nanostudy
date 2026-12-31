import { query } from "$app/server";
import * as v from "valibot";

import { type Question, loadQuestion } from "#lib/server/question/index.ts";
import { questionPreviewFromQuestion } from "#lib/server/question/preview.ts";

export interface QuestionPreview {
  type: string;
  prompt: string;
  marks: number;
  answer: string;
  hint: string | null;
  explanation: string | null;
  steps?: QuestionPreview[] | undefined;
}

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
