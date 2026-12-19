import type { PageServerLoad } from './$types';
import type { QuestionAttempt } from '#lib/types/question/index';
import { fetchQuestionHistory } from '#lib/api/history.remote';

export const load: PageServerLoad = async ({ url }) => {
    const date = url.searchParams.get('date');
    if (!date) {
        throw new Error('Date parameter is required');
    }
    const evaluation = url.searchParams.get('evaluation') ?? "";

    const questionAttempts = await fetchQuestionHistory({ date, evaluation: null });

    const marksAwarded = questionAttempts.reduce((sum: number, attempt: QuestionAttempt) => sum + attempt.marksAwarded, 0);
    const marksAttempted = questionAttempts.reduce((sum: number, attempt: QuestionAttempt) => sum + attempt.question.marks, 0);
    const marksLost = marksAttempted - marksAwarded;
    const percentageCorrect = marksAttempted > 0 ? (marksAwarded / marksAttempted) * 100 : 0;

    const questionsCorrect = questionAttempts.filter((attempt: QuestionAttempt) => attempt.marksAwarded === attempt.question.marks).length;
    const questionsIncorrect = questionAttempts.length - questionsCorrect;

    const filteredAttempts = await fetchQuestionHistory({ date, evaluation });

    return {
        filters: {
            date,
            evaluation,
        },
        filteredQuestions,
        allQuestions,
        stats,
    };
};

