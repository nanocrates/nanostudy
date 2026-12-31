import { sql } from "drizzle-orm";

import { parseLessonData } from "#lib/server/curriculum/lesson.ts";
import { db } from "#lib/server/db/index.ts";
import { course_topics, lessons, topic_lessons } from "#lib/server/db/schema.ts";

export class CourseTopic {
  public constructor(
    public topicId: string,
    public courseId: string,
    public title: string,
    public index: number,
  ) {}

  public static parseRow(row: typeof course_topics.$inferSelect): CourseTopic {
    return new CourseTopic(row.topic_id, row.course_id, row.title, row.index);
  }

  public static async load(topicId: string, courseId: string): Promise<CourseTopic> {
    const [row] = await db.execute<typeof course_topics.$inferSelect>(sql`
        SELECT *
        FROM ${course_topics}
        WHERE ${course_topics.course_id} = ${courseId}
          AND ${course_topics.topic_id} = ${topicId}
        ORDER BY ${course_topics.index} ASC
    `);
    return new CourseTopic(row.topic_id, row.course_id, row.title, row.index);
  }

  public async lessons() {
    const data = await db.execute<typeof lessons.$inferSelect>(sql`
            SELECT *
            FROM ${lessons}
            JOIN ${topic_lessons} ON ${lessons.id} = ${topic_lessons.lesson_id}
            WHERE ${topic_lessons.topic_id} = ${this.topicId}
                AND ${topic_lessons.course_id} = ${this.courseId}
            ORDER BY ${topic_lessons.index} ASC
        `);

    return Promise.all(data.map(parseLessonData));
  }
}
