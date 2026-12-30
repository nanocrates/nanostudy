import {Course} from "#lib/types/curriculum.ts";
import {db} from "#lib/server/db";
import {courses, user_courses} from "#lib/server/db/schema.ts";
import {sql} from "drizzle-orm";
import {col} from "#lib/server/db/query.ts";

export async function fetchCoursesByUserId(
    userId: number,
): Promise<Course[]> {
    const data = await db.execute<typeof courses.$inferSelect>(sql`
        SELECT ${courses}.*
        FROM ${courses}
                 JOIN ${user_courses} ON ${courses.id} = ${user_courses.course_id}
        WHERE ${col(user_courses.user_id)} = ${userId}
    `);
    console.log(data);
    return data.map((row) => new Course(
        row.id,
        row.title,
        row.level,
        row.exam_board,
        row.grade_scale,
    ));
}