import {
    bigint,
    boolean,
    doublePrecision,
    foreignKey,
    integer,
    jsonb,
    pgTable,
    primaryKey,
    text,
    timestamp,
    unique,
} from "drizzle-orm/pg-core";

export interface ConstrainedVariable {
    name: string;
    min: number;
    max: number;
    step: number;
    exclude: number[];
}

export interface DerivedVariable {
    name: string;
    expression: string;
}

export const courses = pgTable("courses", {
    exam_board: text("exam_board"),
    grade_scale: text("grade_scale"),
    id: text("id").primaryKey(),
    level: text("level"),
    title: text("title").notNull(),
}).enableRLS();

export const course_topics = pgTable(
    "course_topics",
    {
        course_id: text("course_id")
            .notNull()
            .references(() => courses.id),
        index: integer("index").notNull(),
        title: text("title").notNull(),
        topic_id: text("topic_id").notNull(),
    },
    (table) => [primaryKey({ columns: [table.topic_id, table.course_id] })],
).enableRLS();

export const lessons = pgTable("lessons", {
    id: text("id").primaryKey(),
    prerequisites: jsonb("prerequisites")
        .$type<string[]>()
        .notNull()
        .default([]),
    read_content: text("read_content"),
    title: text("title").notNull(),
}).enableRLS();

export const topic_lessons = pgTable(
    "topic_lessons",
    {
        course_id: text("course_id").notNull(),
        index: integer("index").notNull(),
        lesson_id: text("lesson_id")
            .notNull()
            .references(() => lessons.id),
        topic_id: text("topic_id").notNull(),
    },
    (table) => [
        primaryKey({
            columns: [table.course_id, table.topic_id, table.lesson_id],
        }),
        foreignKey({
            columns: [table.topic_id, table.course_id],
            foreignColumns: [course_topics.topic_id, course_topics.course_id],
        }),
    ],
).enableRLS();

export const basic_questions = pgTable("nanostudy_basic_questions", {
    answers: jsonb("answers").$type<string[]>().notNull().default([]),
    explanation: text("explanation"),
    hint: text("hint"),
    id: text("id").primaryKey(),
    marks: integer("marks").notNull().default(1),
    prompt: text("prompt").notNull(),
}).enableRLS();

export const cloze_questions = pgTable("nanostudy_cloze_questions", {
    answers: jsonb("answers").$type<string[][]>().notNull().default([]),
    explanation: text("explanation"),
    hint: text("hint"),
    id: text("id").primaryKey(),
    marks: integer("marks").notNull().default(1),
    prompt: text("prompt").notNull(),
}).enableRLS();

export const maths_questions = pgTable("nanostudy_maths_questions", {
    answers: jsonb("answers").$type<string[]>().notNull().default([]),
    constrained: jsonb("constrained")
        .$type<ConstrainedVariable[]>()
        .notNull()
        .default([]),
    constraints: jsonb("constraints").$type<string[]>().notNull().default([]),
    derived: jsonb("derived").$type<DerivedVariable[]>().notNull().default([]),
    explanation: text("explanation"),
    hint: text("hint"),
    id: text("id").primaryKey(),
    marking_type: text("marking_type"),
    marks: integer("marks").notNull().default(1),
    prompt: text("prompt").notNull(),
}).enableRLS();

export const multistep_questions = pgTable("nanostudy_multistep_questions", {
    id: text("id").primaryKey(),
    prompt: text("prompt").notNull(),
}).enableRLS();

export const multistep_question_parts = pgTable(
    "nanostudy_multistep_question_parts",
    {
        index: integer("index").notNull(),
        multistep_id: text("multistep_id")
            .notNull()
            .references(() => multistep_questions.id),
        part_question_id: text("part_question_id").notNull(),
    },
    (table) => [primaryKey({ columns: [table.multistep_id, table.index] })],
).enableRLS();

export const multimaths_questions = pgTable("nanostudy_multimaths_questions", {
    constrained: jsonb("constrained")
        .$type<ConstrainedVariable[]>()
        .notNull()
        .default([]),
    constraints: jsonb("constraints").$type<string[]>().notNull().default([]),
    derived: jsonb("derived").$type<DerivedVariable[]>().notNull().default([]),
    id: text("id").primaryKey(),
    prompt: text("prompt").notNull(),
}).enableRLS();

export const multimaths_question_parts = pgTable(
    "nanostudy_multimaths_question_parts",
    {
        index: integer("index").notNull(),
        multimaths_id: text("multimaths_id")
            .notNull()
            .references(() => multimaths_questions.id),
        part_question_id: text("part_question_id").notNull(),
        variable_mapping: jsonb("variable_mapping")
            .$type<Record<string, string>>()
            .notNull()
            .default({}),
    },
    (table) => [primaryKey({ columns: [table.multimaths_id, table.index] })],
).enableRLS();

export const lesson_questions = pgTable(
    "nanostudy_lesson_questions",
    {
        index: integer("index").notNull(),
        lesson_id: text("lesson_id")
            .notNull()
            .references(() => lessons.id),
        question_id: text("question_id").notNull(),
    },
    (table) => [primaryKey({ columns: [table.lesson_id, table.question_id] })],
).enableRLS();

export const users = pgTable(
    "nanostudy_users",
    {
        admin: boolean("admin").notNull().default(false),
        id: integer("id").generatedAlwaysAsIdentity(),
        password_hash: text("password_hash").notNull(),
        username: text("username").notNull(),
    },
    (table) => [
        unique().on(table.id, table.username),
        primaryKey({ columns: [table.id] }),
    ],
).enableRLS();

export const user_sessions = pgTable(
    "nanostudy_user_sessions",
    {
        expiration: bigint("expiration", { mode: "number" }).notNull(),
        token: text("token").notNull(),
        user_id: integer("user_id").notNull(),
    },
    (table) => [primaryKey({ columns: [table.user_id, table.token] })],
).enableRLS();

export const user_courses = pgTable(
    "nanostudy_user_courses",
    {
        course_id: text("course_id").notNull(),
        user_id: integer("user_id").notNull(),
    },
    (table) => [primaryKey({ columns: [table.user_id, table.course_id] })],
).enableRLS();

export const test_logs = pgTable("nanostudy_test_logs", {
    attempt_id: integer("attempt_id").generatedAlwaysAsIdentity(),
    date: timestamp("date", { withTimezone: true }).notNull().defaultNow(),
    lesson_id: text("lesson_id").notNull(),
    marks: integer("marks").notNull(),
    max_marks: integer("max_marks").notNull(),
    user_id: integer("user_id").notNull(),
}).enableRLS();

export const test_question_logs = pgTable("nanostudy_test_question_logs", {
    answer_attempt: text("answer_attempt"),
    attempt_id: integer("attempt_id").generatedAlwaysAsIdentity(),
    date: timestamp("date", { withTimezone: true }).notNull().defaultNow(),
    marks: integer("marks").notNull(),
    max_marks: integer("max_marks").notNull(),
    question_id: text("question_id").notNull(),
    steps: jsonb("steps").$type<
        {
            question_id: string;
            marks: number;
            max_marks: number;
            answer_attempt: string | null;
            steps: any;
        }[]
    >(),
    user_id: integer("user_id").notNull(),
}).enableRLS();

export const review_schedule = pgTable(
    "nanostudy_review_schedule",
    {
        difficulty: doublePrecision("difficulty").notNull().default(0),
        due: timestamp("due", { withTimezone: true }).notNull(),
        lapses: integer("lapses").notNull().default(0),
        last_review_at: timestamp("last_review_at", { withTimezone: true }),
        learning_step: integer("learning_step").notNull().default(0),
        question_id: text("question_id").notNull(),
        reps: integer("reps").notNull().default(0),
        schedule_status: text("schedule_status").notNull().default("new"),
        scheduled_days: doublePrecision("scheduled_days").notNull().default(0),
        stability: doublePrecision("stability").notNull().default(0),
        stability_fast: doublePrecision("stability_fast").notNull().default(0),
        state: integer("state").notNull().default(0), // 0=New, 1=Learning, 2=Review, 3=Relearning
        user_id: integer("user_id").notNull(),
    },
    (table) => [primaryKey({ columns: [table.user_id, table.question_id] })],
).enableRLS();

