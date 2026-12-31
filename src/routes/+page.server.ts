import { displayQuestion } from "#lib/api/question/display.remote.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
  const exampleQuestion = await displayQuestion("complex-subtraction");
  return {
    exampleQuestion,
  };
};
