import { error } from "@sveltejs/kit";

import { Lesson } from "#lib/server/curriculum/lesson.ts";
import type { Question } from "#lib/server/question/index.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const lesson = await Lesson.load(params.id);

  if (!lesson) {
    error(
      404,
      "That lesson can't be found, so you can't take a test on it. Did you type the URL manually? If so, try clicking 'Discover Topics' above and find it that way.",
    );
  }

  const allQuestions: Question[] = await lesson.questions(),
    questionIds: string[] = allQuestions.map((x) => x.id),
    totalMarks: number = questionIds.length; // TODO: add mark counter

  return {
    lesson,
    questionIds,
    totalMarks,
  };
};
