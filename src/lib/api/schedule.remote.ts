import { query } from "$app/server";

import { requireLogin } from "#lib/server/auth/token.ts";
import { getDueQuestions } from "#lib/server/schedule/review.ts";
import type { StudySchedule } from "#lib/types/schedule.ts";

export const getReviewSchedule = query(async (): Promise<StudySchedule> => {
  const userId = requireLogin().id;
  if (!userId) {
    throw new Error("User not logged in");
  }
  return getDueQuestions(userId);
});
