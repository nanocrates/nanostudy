import { error } from "@sveltejs/kit";

import { Lesson } from "#lib/server/curriculum/lesson.ts";
import { questionPreviewFromQuestion } from "#lib/server/question/preview.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const lesson = await Lesson.load(params.id);

  if (!lesson) {
    error(
      404,
      "That lesson can't be found. Did you type the URL manually? If so, try clicking 'Discover Topics' above and find it that way.",
    );
  }

  const prerequisites = await lesson.prerequisites();
  const questionPreviews = await Promise.all(
    (await lesson.questions()).map(questionPreviewFromQuestion),
  );

  return {
    lesson,
    prerequisites,
    questionPreviews,
  };
};
