import { fetchMultimathsQuestionById } from "#lib/api/question.remote";
import { Question } from ".";

export class MultimathsQuestion extends Question {
    public readonly type: string = "multimaths";
    public steps: Question[];

    public constructor(id: string, prompt: string, steps: Question[]) {
        if (steps.length === 0) {
            throw new Error("MultimathsQuestion must have at least one step.");
        }
        const {answer} = steps.at(-1),
         totalMarks = steps.reduce((sum, step) => sum + step.marks, 0);
        super(id, prompt, totalMarks, answer);
        this.steps = steps;
    }

    public static       async load(id: string): Promise<MultimathsQuestion | null> {
        return fetchMultimathsQuestionById({ questionId: id });
    }
}
