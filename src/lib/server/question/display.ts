import { ClozeQuestion } from "#lib/server/question/cloze.ts";
import { type AnswerInputType, answerInputTypeFromQuestion } from "#lib/server/question/input.ts";
import { MultimathsQuestion } from "#lib/server/question/multimaths.ts";
import { MultistepQuestion } from "#lib/server/question/multistep.ts";
import type { Question } from "#lib/server/question/question.ts";

export interface QuestionDisplay {
  id: string;
  type: string;
  prompt: string;
  marks: number;
  hint: string | null;
  steps?: QuestionDisplay[] | undefined;
  inputType: AnswerInputType | null;
}

export function promptDisplayFromQuestion(question: Question): string {
  let { prompt } = question;
  if (question instanceof ClozeQuestion) {
    prompt = prompt.replaceAll("[[]]", "___");
  }
  return prompt;
}

export async function questionDisplayFromQuestion(question: Question): Promise<QuestionDisplay> {
  let steps;
  if (question instanceof MultimathsQuestion || question instanceof MultistepQuestion) {
    steps = await Promise.all(question.steps.map(questionDisplayFromQuestion));
  }

  return {
    id: question.id,
    type: question.type,
    prompt: promptDisplayFromQuestion(question),
    hint: question.answer.hint(),
    marks: question.marks,
    steps,
    inputType: answerInputTypeFromQuestion(question),
  };
}
