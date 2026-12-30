import { sql } from "drizzle-orm";

import { db } from "#lib/server/db";
import { col } from "#lib/server/db/query.ts";
import { courses, user_courses } from "#lib/server/db/schema.ts";
import { Course } from "#lib/types/curriculum.ts";

export async function fetchCoursesByUserId(userId: number): Promise<Course[]> {
  const data = await db.execute<typeof courses.$inferSelect>(sql`
        SELECT ${courses}.*
        FROM ${courses}
                 JOIN ${user_courses} ON ${courses.id} = ${user_courses.course_id}
        WHERE ${col(user_courses.user_id)} = ${userId}
    `);

  return data.map(
    (row) => new Course(row.id, row.title, row.level, row.exam_board, row.grade_scale),
  );
}
