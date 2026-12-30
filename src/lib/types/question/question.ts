import type { Answer } from "./answer";

export abstract class Question<T extends Answer = Answer> {
  public abstract readonly type: string;
  public constructor(
    public id: string,
    public prompt: string,
    public marks = 1,
    public answer: T,
  ) {}

  public static async load(id: string): Promise<Question | null> {
    const { BasicQuestion } = await import("./basic");
    let question = BasicQuestion.load(id);
    if (question) {
      return question;
    }

    const { ClozeQuestion } = await import("./cloze");
    question = ClozeQuestion.load(id);
    if (question) {
      return question;
    }

    const { MultistepQuestion } = await import("./multistep");
    question = MultistepQuestion.load(id);
    if (question) {
      return question;
    }

    const { MathsQuestion } = await import("./maths");
    question = MathsQuestion.load(id);
    if (question) {
      return question;
    }

    const { MultimathsQuestion } = await import("./multimaths");
    question = MultimathsQuestion.load(id);
    if (question) {
      return question;
    }
  }

  public static async example(): Promise<Question | null> {
    return Question.load("example-question");
  }
}
