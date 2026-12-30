import { Course } from "#lib/server/curriculum/course.ts";

export async function load(): Promise<{ courses: Course[] }> {
  return {
    courses: await Course.all(),
  };
}
