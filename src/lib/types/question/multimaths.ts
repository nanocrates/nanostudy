import { fetchMultimathsQuestionById } from "#lib/api/question.remote";
import { Answer, Question } from ".";

export class MultimathsQuestion extends Question<Answer> {
    readonly type: string = "multimaths";
    public steps: Question[];

    constructor(
        id: string,
        prompt: string,
        steps: Question<Answer>[],
    ) {
        if (steps.length === 0) {
            throw new Error("MultimathsQuestion must have at least one step.");
        }
        const answer = steps[steps.length - 1].answer;
        const totalMarks = steps.reduce((sum, step) => sum + step.marks, 0);
        super(id, prompt, totalMarks, answer);
        this.steps = steps;
    }

    static async load(id: string): Promise<MultimathsQuestion | null> {
        return await fetchMultimathsQuestionById({ questionId: id });
    }

}
