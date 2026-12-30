import { fetchBasicQuestionById } from "#lib/api/question.remote";
import { Question } from "#lib/types/question/question";
import { Answer } from "#lib/types/question/answer";

export class BasicQuestion extends Question {
    public readonly type: string = "basic";

    public constructor(
        id: string,
        prompt: string,
        marks: number,
        answer: BasicAnswer,
    ) {
        super(id, prompt, marks, answer);
    }

    public static       async load(id: string): Promise<BasicQuestion | null> {
        return fetchBasicQuestionById({ questionId: id });
    }
}

export class BasicAnswer extends Answer {
    public constructor(
        public validAnswers: string[],
        public basicHint: string | null,
        public basicExplanation: string | null,
    ) {
        super();
    }

    public display(): string {
        return this.validAnswers[0];
    }

    public hint(): string | null {
        return this.basicHint;
    }

    public explanation(): string | null {
        return this.basicExplanation;
    }

    public awardMarks(studentAnswer: string, maxMarks: number): number {
        const trimmedStudentAnswer = studentAnswer.trim();
        return this.validAnswers.includes(trimmedStudentAnswer) ? maxMarks : 0;
    }
}
