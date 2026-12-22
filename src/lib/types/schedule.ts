import type { ScheduleStatus, State } from "ts-fsrs";
import { Question } from "./question";

export class QuestionSchedule {
    constructor(
        public question: Question,
        public due: Date | null,
        public lastReviewAt: Date | null,
        public stability: number | null,
        public stabilityFast: number | null,
        public difficulty: number | null,
        public scheduledDays: number | null,
        public learningStep: number | null,
        public reps: number | null,
        public lapses: number | null,
        public state: State | null,
        public scheduleStatus: ScheduleStatus | null,
    ) {}
}

export class StudySchedule {
    constructor(public questions: QuestionSchedule[]) {}
}
