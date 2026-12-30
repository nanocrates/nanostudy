import {
    fetchCourseById,
    fetchCourseTopicByCourseIdAndTopicId,
    fetchCourseTopicsByCourseId,
    fetchCourses,
    fetchLessonsByCourseId,
    fetchLessonsByCourseIdAndTopicId,
} from "#lib/api/curriculum.remote";

export class Course {
    public constructor(
        public id: string,
        public title: string,
        public level: string | null,
        public examBoard: string | null,
        public gradeScale: string | null,
    ) {}

    public       async topics() {
        return fetchCourseTopicsByCourseId({ courseId: this.id });
    }

    public       async lessons() {
        return fetchLessonsByCourseId({ courseId: this.id });
    }

    public static       async load(id: string): Promise<Course> {
        return fetchCourseById({ courseId: id });
    }

    public static       async all() {
        return fetchCourses();
    }
}

export class CourseTopic {
    public constructor(
        public topicId: string,
        public courseId: string,
        public title: string,
        public index: number,
    ) {}

    public       async lessons() {
        return fetchLessonsByCourseIdAndTopicId({
            courseId: this.courseId,
            topicId: this.topicId,
        });
    }

    public static       async load(topicId: string, courseId: string) {
        return fetchCourseTopicByCourseIdAndTopicId({
            courseId,
            topicId,
        });
    }
}
