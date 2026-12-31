import { error } from "@sveltejs/kit";
import { inArray, sql } from "drizzle-orm";

import { db } from "#lib/server/db/index.ts";
import { lesson_questions, lessons } from "#lib/server/db/schema.ts";
import type { Question } from "#lib/server/question/index.ts";
import { loadQuestion } from "#lib/server/question/index.ts";

export class Lesson {
  public constructor(
    public id: string,
    public title: string,
    public readContent: string | null,
  ) {}

  public static async load(lessonId: string): Promise<Lesson | null> {
    const data = await db.execute<typeof lessons.$inferSelect>(sql`
        SELECT *
        FROM ${lessons}
        WHERE ${lessons.id} = ${lessonId}
    `);
    const [lessonData] = data;
    if (lessonData === undefined) {
      return null;
    }

    return new Lesson(lessonData.id, lessonData.title, lessonData.read_content);
  }

  public static parseRow(
    row:
      | {
          id: string;
          title: string;
          read_content: string | null;
        }
      | null
      | undefined,
  ): Lesson | null {
    if (row === null || row === undefined) {
      return null;
    }
    return new Lesson(row.id, row.title, row.read_content);
  }

  public async prerequisites(): Promise<Lesson[]> {
    const rows = await db.execute<{ prerequisites: string[] | null }>(sql`
                SELECT prerequisites
                FROM ${lessons}
                WHERE id = ${this.id}
      `),
      prereqIds = rows[0]?.prerequisites;

    if (!prereqIds || prereqIds.length === 0) {
      return [];
    }

    const data = await db.execute<typeof lessons.$inferSelect>(sql`
        SELECT *
        FROM ${lessons}
        WHERE ${inArray(lessons.id, prereqIds)}
    `);

    return await data.map(Lesson.parseRow);
  }

  public async questions(): Promise<Question[]> {
    const questionIdRows = await db.execute<{ question_id: string }>(sql`
        SELECT ${lesson_questions.question_id}
        FROM ${lesson_questions}
        WHERE ${lesson_questions.lesson_id} = ${this.id}
        ORDER BY ${lesson_questions.index} ASC
    `);
    const questionIds = questionIdRows.map((row: { question_id: string }) => row.question_id);

    const questions = await Promise.all(
      questionIds.map(async (questionId: string) => {
        const question = await loadQuestion(questionId);

        if (!question) {
          error(
            500,
            "This lesson in the database contains an entry which points to a non-existent question. Please report this to report@nanostudy.co.uk",
          );
        }
        return question;
      }),
    );

    return questions;
  }
}

export const parseLessonData = (lessonData: typeof lessons.$inferSelect): Lesson | null =>
  new Lesson(lessonData.id, lessonData.title, lessonData.read_content);
