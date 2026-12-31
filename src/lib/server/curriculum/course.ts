import { sql } from "drizzle-orm";

import type { Lesson } from "#lib/server/curriculum/lesson.ts";
import { parseLessonData } from "#lib/server/curriculum/lesson.ts";
import { CourseTopic } from "#lib/server/curriculum/topic.ts";
import { db } from "#lib/server/db/index.ts";
import { course_topics, courses, lessons, topic_lessons } from "#lib/server/db/schema.ts";

export class Course {
  public constructor(
    public id: string,
    public title: string,
    public level: string | null,
    public examBoard: string | null,
    public gradeScale: string | null,
  ) {}

  public static async load(id: string): Promise<Course> {
    const data = await db.execute<typeof courses.$inferSelect>(sql`
                SELECT *
                FROM ${courses}
                WHERE ${courses.id} = ${id}
      `),
      [row] = data;
    return new Course(row.id, row.title, row.level, row.exam_board, row.grade_scale);
  }

  public static async all(): Promise<Course[]> {
    const data = await db.execute<typeof courses.$inferSelect>(sql`
        SELECT *
        FROM ${courses}
    `);
    return data.map(
      (row) => new Course(row.id, row.title, row.level, row.exam_board, row.grade_scale),
    );
  }

  public async topics(): Promise<CourseTopic[]> {
    const data = await db.execute<typeof course_topics.$inferSelect>(sql`
        SELECT *
        FROM ${course_topics}
        WHERE ${course_topics.course_id} = ${this.id}
        ORDER BY ${course_topics.index} ASC
    `);
    return data.map((row) => new CourseTopic(row.topic_id, row.course_id, row.title, row.index));
  }

  public async lessons(): Promise<Lesson[]> {
    const data = await db.execute<typeof lessons.$inferSelect>(sql`
        SELECT *
        FROM ${lessons}
                 JOIN ${topic_lessons} ON ${lessons.id} = ${topic_lessons.lesson_id}
        WHERE ${topic_lessons.course_id} = ${this.id}
        ORDER BY ${topic_lessons.index} ASC
    `);

    return Promise.all(data.map(parseLessonData));
  }
}
