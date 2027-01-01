import { ClozeQuestion } from "#lib/server/question/cloze.ts";
import { MultimathsQuestion } from "#lib/server/question/multimaths.ts";
import { MultistepQuestion } from "#lib/server/question/multistep.ts";
import type { Question } from "#lib/server/question/question.ts";

export interface QuestionPreview {
  id: string;
  type: string;
  prompt: string;
  marks: number;
  answer: string;
  hint: string | null;
  explanation: string | null;
  steps?: QuestionPreview[] | undefined;
}

export function promptPreviewFromQuestion(question: Question): string {
  let { prompt } = question;
  if (question instanceof ClozeQuestion) {
    for (const [missing] of question.answer.answerBoxes) {
      prompt = prompt.replace("[[]]", missing);
    }
  }
  return prompt;
}

export async function questionPreviewFromQuestion(question: Question): Promise<QuestionPreview> {
  let steps;
  if (question instanceof MultimathsQuestion || question instanceof MultistepQuestion) {
    steps = await Promise.all(question.steps.map(questionPreviewFromQuestion));
  }

  return {
    id: question.id,
    type: question.type,
    prompt: promptPreviewFromQuestion(question),
    marks: question.marks,
    answer: question.answer.display(),
    hint: question.answer.hint(),
    explanation: question.answer.explanation(),
    steps,
  };
}
