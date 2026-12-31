import type { Answer } from "./answer.ts";

export abstract class Question<T extends Answer = Answer> {
  public abstract readonly type: string;
  public constructor(
    public id: string,
    public prompt: string,
    public marks = 1,
    public answer: T,
  ) {}
}
