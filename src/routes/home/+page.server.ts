import { getReviewSchedule } from "#lib/api/schedule.remote.ts";
import { requireLogin } from "#lib/server/auth/token.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
  const user = requireLogin(),
    reviewSchedule = await getReviewSchedule();

  return {
    reviewSchedule,
    user,
  };
};
