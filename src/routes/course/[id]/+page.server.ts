import { error } from "@sveltejs/kit";

import { Course } from "#lib/server/curriculum/course.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const course = await Course.load(params.id);

  if (!course) {
    error(
      404,
      "That course can't be found. Did you type the URL manually? If so, try clicking 'Discover Topics' above and find it that way.",
    );
  }

  const topicMeta = await course.topics();
  const topics = topicMeta.map((topic) => ({
    // oxlint-disable-next-line typescript/no-misused-spread
    ...topic,
    lessons: topic.lessons(),
  }));

  return {
    course,
    topics,
  };
};
