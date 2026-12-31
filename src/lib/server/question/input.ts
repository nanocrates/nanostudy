import { BasicQuestion } from "#lib/server/question/basic.ts";
import { ClozeQuestion } from "#lib/server/question/cloze.ts";
import { MathsQuestion } from "#lib/server/question/maths.ts";
import { MultimathsQuestion } from "#lib/server/question/multimaths.ts";
import { MultistepQuestion } from "#lib/server/question/multistep.ts";
import type { Question } from "#lib/server/question/question.ts";

export function answerInputTypeFromQuestion(question: Question): AnswerInputType | null {
  if (question instanceof MultimathsQuestion || question instanceof MultistepQuestion) {
    return "none"; // Multimaths questions do not have a single answer input; they consist of multiple steps.
  }
  if (question instanceof BasicQuestion) {
    return "raw";
  }
  if (question instanceof MathsQuestion) {
    return "maths";
  }
  if (question instanceof ClozeQuestion) {
    return "cloze";
  }
  return null;
}

export type AnswerInputType = "raw" | "maths" | "none" | "cloze";
