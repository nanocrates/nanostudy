import { loadQuestion } from "#lib/server/question/load.ts";

export interface AnswerSubmission {
  questionId: string;
  studentAnswer: string;
  steps?: AnswerSubmission[] | undefined;
}

export interface AnswerResult {
  questionId: string;
  marksAwarded: number;
  maxMarks: number;
  studentAnswer: string;
  correctAnswer: string;
  hint: string | null;
  explanation: string | null;
  steps?: AnswerResult[] | undefined;
}

export async function markAnswerSubmission(
  submission: AnswerSubmission,
): Promise<AnswerResult | null> {
  const question = await loadQuestion(submission.questionId);
  if (question === null) {
    return null;
  }
  const marksAwarded = question.answer.awardMarks(submission.studentAnswer, question.marks);
  const correctAnswer = question.answer.display();
  const stepPromises = submission.steps?.map((step) => markAnswerSubmission(step));
  const steps = stepPromises
    ? (await Promise.all(stepPromises)).filter((step) => step !== null)
    : undefined;
  return {
    questionId: submission.questionId,
    marksAwarded,
    maxMarks: question.marks,
    studentAnswer: submission.studentAnswer,
    correctAnswer,
    hint: question.answer.hint(),
    explanation: question.answer.explanation(),
    steps,
  };
}
