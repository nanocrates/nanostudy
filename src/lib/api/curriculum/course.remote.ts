import { query } from "$app/server";

import { Course } from "#lib/server/curriculum/course.ts";

export const getCourses = query((): Promise<Course[]> => Course.all());
