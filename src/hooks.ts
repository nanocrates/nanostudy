import type { Transport } from "@sveltejs/kit/hooks";
import { Course, CourseTopic } from "#lib/types/curriculum";
import { Lesson } from "#lib/types/lesson";
import {
    Question,
    Answer,
    BasicQuestion,
    BasicAnswer,
    ClozeQuestion,
    ClozeAnswer,
    MultistepQuestion,
    QuestionAttempt,
    MathsQuestion,
} from "#lib/types/question";
import { MathsQuestionTemplate } from "#lib/generator";
import { MathsAnswer } from "#lib/types/question/maths";
import { MultimathsQuestion } from "#lib/types/question/multimaths";
import { User } from "#lib/types/user.ts";
import { UserStatistics } from "#lib/user/statistics.ts";
import { TestAttempt } from "#lib/types/question/answer.ts";
import { QuestionSchedule, StudySchedule } from "#lib/types/schedule.ts";

const models: Record<string, any> = {
    Course,
    CourseTopic,
    Lesson,
    Question,
    Answer,
    BasicAnswer,
    BasicQuestion,
    ClozeQuestion,
    ClozeAnswer,
    MultistepQuestion,
    MathsQuestion,
    MathsQuestionTemplate,
    MultimathsQuestion,
    MathsAnswer,
    QuestionAttempt,
    TestAttempt,
    User,
    UserStatistics,
    QuestionSchedule,
    StudySchedule,
};

export const transport: Transport = {
    Model: {
        encode: (v: any) =>
            v?.constructor?.name in models && [v.constructor.name, { ...v }],
        decode: ([name, data]: [string, any]) => {
            const Cls = models[name];
            return Cls
                ? Object.assign(Object.create(Cls.prototype), data)
                : data;
        },
    },
};
