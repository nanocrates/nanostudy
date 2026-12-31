import { getReviewSchedule } from "#lib/api/schedule.remote.ts";
import { requireLogin } from "#lib/server/auth/token.ts";
import { Course } from "#lib/server/curriculum/course.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
  const user = requireLogin();
  const courses = await Course.all();
  const reviewSchedule = await getReviewSchedule();

  return {
    user,
    courses,
    reviewSchedule,
  };
};
