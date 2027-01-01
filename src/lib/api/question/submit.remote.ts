import { command } from "$app/server";
import * as v from "valibot";

import { type AnswerSubmission, markAnswerSubmission } from "#lib/server/question/submit.ts";

const AnswerSubmissionSchema: v.GenericSchema<AnswerSubmission> = v.object({
  questionId: v.string(),
  studentAnswer: v.string(),
  steps: v.optional(v.array(v.lazy(() => AnswerSubmissionSchema))),
});

export const submitAnswer = command(AnswerSubmissionSchema, async (submission) => {
  const result = await markAnswerSubmission(submission);
  if (result === null) {
    throw new Error(`Question with ID ${submission.questionId} not found`);
  }
  return result;
});
