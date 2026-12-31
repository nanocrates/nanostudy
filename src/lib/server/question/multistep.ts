import { fetchMultistepQuestionById } from "#lib/api/question.remote.ts";

import { Question } from "./index.ts";

export class MultistepQuestion extends Question {
  public readonly type: string = "multistep";

  public constructor(
    id: string,
    prompt: string,
    public steps: Question[],
  ) {
    const lastQuestion = steps.at(-1) ?? null;
    if (!lastQuestion) {
      throw new Error("MultistepQuestion must have at least one step.");
    }
    const { answer } = lastQuestion;
    const totalMarks = steps.reduce((sum, step) => sum + step.marks, 0);
    super(id, prompt, totalMarks, answer);
  }

  public static load(id: string): Promise<MultistepQuestion | null> {
    return fetchMultistepQuestionById({ questionId: id });
  }
}
