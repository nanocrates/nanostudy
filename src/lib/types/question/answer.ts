import type { Question } from "./question";

export abstract class Answer {
    public abstract display(): string;
    public abstract hint(): string | null;
    public abstract explanation(): string | null;
    public abstract awardMarks(studentAnswer: string, maxMarks: number): number;
}

export class QuestionAttempt {
    constructor(
        public question: Question,
        public marksAwarded: number,
        public studentAnswer: string | undefined,
        public steps: QuestionAttempt[] | undefined = undefined,
    ) {}

    serialise(): any {
        return {
            questionId: this.question.id,
            marks: this.marksAwarded,
            max_marks: this.question.marks,
            studentAnswer: this.studentAnswer,
            steps: this.steps?.map((step) => step.serialise()),
        };
    }
}

export class TestAttempt {
    constructor(
        public lessonId: string,
        public marksAwarded: number,
        public maxMarks: number,
    ) {}
}
