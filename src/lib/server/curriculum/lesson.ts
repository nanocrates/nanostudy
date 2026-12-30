import type { lessons } from "#lib/server/db/schema.ts";
import { Lesson } from "#lib/types/lesson.ts";

export const parseLessonData = (lessonData: typeof lessons.$inferSelect): Lesson =>
  new Lesson(lessonData.id, lessonData.title, lessonData.read_content);
