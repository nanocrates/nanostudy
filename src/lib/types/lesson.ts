import {
    fetchLessonById,
    fetchLessonPrerequisitesByLessonId,
    fetchQuestionsByLessonId,
} from "#lib/api/lesson.remote";
import type { Question } from "#lib/types/question";

export class Lesson {
    public constructor(
        public id: string,
        public title: string,
        public readContent: string | null,
    ) {}

    public static async load(lessonId: string) {
        const lessonData = await fetchLessonById({ lessonId });
        if (!lessonData) {
            throw new Error(`Lesson with ID ${lessonId} not found`);
        }
        return new Lesson(
            lessonData.id,
            lessonData.title,
            lessonData.readContent,
        );
    }

    public       async prerequisites(): Promise<Lesson[]> {
        return fetchLessonPrerequisitesByLessonId({ lessonId: this.id });
    }

    public       async questions(): Promise<Question[]> {
        return fetchQuestionsByLessonId({ lessonId: this.id });
    }
}
