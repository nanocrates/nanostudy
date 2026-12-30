import { Course } from "#lib/types/curriculum";

export async function load(): Promise<{ courses: Course[] }> {
  return {
    courses: await Course.all(),
  };
}
