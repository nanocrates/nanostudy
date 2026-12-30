import type { Transport } from "@sveltejs/kit/hooks";
import { Course, CourseTopic } from "#lib/types/curriculum";
import { Lesson } from "#lib/types/lesson";
import {
    Answer,
    BasicAnswer,
    BasicQuestion,
    ClozeAnswer,
    ClozeQuestion,
    MathsQuestion,
    MultistepQuestion,
    Question,
    QuestionAttempt,
} from "#lib/types/question";
import { MathsQuestionTemplate } from "#lib/generator";
import { MathsAnswer } from "#lib/types/question/maths";
import { MultimathsQuestion } from "#lib/types/question/multimaths";
import { User } from "#lib/types/user.ts";
import { UserStatistics } from "#lib/user/statistics.ts";
import { TestAttempt } from "#lib/types/question/answer.ts";
import { QuestionSchedule, StudySchedule } from "#lib/types/schedule.ts";

const models: Record<string, any> = {
    Answer,
    BasicAnswer,
    BasicQuestion,
    ClozeAnswer,
    ClozeQuestion,
    Course,
    CourseTopic,
    Lesson,
    MathsAnswer,
    MathsQuestion,
    MathsQuestionTemplate,
    MultimathsQuestion,
    MultistepQuestion,
    Question,
    QuestionAttempt,
    QuestionSchedule,
    StudySchedule,
    TestAttempt,
    User,
    UserStatistics,
};

export const transport: Transport = {
    Model: {
        decode: ([name, data]: [string, any]) => {
            const Cls = models[name];
            return Cls
                ? Object.assign(Object.create(Cls.prototype), data)
                : data;
        },
        encode: (v: any) =>
            v?.constructor?.name in models && [v.constructor.name, { ...v }],
    },
};
