import { BasicQuestion } from "#lib/server/question/basic.ts";
import { ClozeQuestion } from "#lib/server/question/cloze.ts";
import { MathsQuestion } from "#lib/server/question/maths.ts";
import { MultimathsQuestion } from "#lib/server/question/multimaths.ts";
import { MultistepQuestion } from "#lib/server/question/multistep.ts";
import type { Question } from "#lib/server/question/question.ts";

export async function loadQuestion(id: string): Promise<Question | null> {
  return (
    (await BasicQuestion.load(id)) ??
    (await ClozeQuestion.load(id)) ??
    (await MultistepQuestion.load(id)) ??
    (await MathsQuestion.load(id)) ??
    (await MultimathsQuestion.load(id)) ??
    null
  );
}
