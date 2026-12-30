import type { Question } from "./question";

export abstract class Answer {
    public abstract display(): string;
    public abstract hint(): string | null;
    public abstract explanation(): string | null;
    public abstract awardMarks(studentAnswer: string, maxMarks: number): number;
}

export class QuestionAttempt {
    public constructor(
        public question: Question,
        public marksAwarded: number,
        public studentAnswer: string | undefined,
        public steps?: QuestionAttempt[] | undefined,
    ) {}

    public serialise(): any {
        return {
            marks: this.marksAwarded,
            max_marks: this.question.marks,
            questionId: this.question.id,
            steps: this.steps?.map((step) => step.serialise()),
            studentAnswer: this.studentAnswer,
        };
    }
}

export class TestAttempt {
    public constructor(
        public lessonId: string,
        public marksAwarded: number,
        public maxMarks: number,
    ) {}
}
