import { fetchMultistepQuestionById } from "#lib/api/question.remote";
import { Question } from ".";

export class MultistepQuestion extends Question {
    public readonly type: string = "multistep";
    public steps: Question[];

    public constructor(id: string, prompt: string, steps: Question[]) {
        if (steps.length === 0) {
            throw new Error("MultistepQuestion must have at least one step.");
        }
        const {answer} = steps.at(-1),
         totalMarks = steps.reduce((sum, step) => sum + step.marks, 0);
        super(id, prompt, totalMarks, answer);
        this.steps = steps;
    }

    public static       async load(id: string): Promise<MultistepQuestion | null> {
        return fetchMultistepQuestionById({ questionId: id });
    }
}
