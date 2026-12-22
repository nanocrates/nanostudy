import {
    bigint,
    boolean,
    date,
    foreignKey,
    integer,
    jsonb,
    pgTable,
    primaryKey,
    text,
    unique,
    timestamp,
    doublePrecision,
} from "drizzle-orm/pg-core";

export type ConstrainedVariable = {
    name: string;
    min: number;
    max: number;
    step: number;
    exclude: number[];
};

export type DerivedVariable = {
    name: string;
    expression: string;
};

export const courses = pgTable("courses", {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    level: text("level"),
    exam_board: text("exam_board"),
    grade_scale: text("grade_scale"),
}).enableRLS();

export const course_topics = pgTable(
    "course_topics",
    {
        topic_id: text("topic_id").notNull(),
        course_id: text("course_id")
            .notNull()
            .references(() => courses.id),
        title: text("title").notNull(),
        index: integer("index").notNull(),
    },
    (table) => [primaryKey({ columns: [table.topic_id, table.course_id] })],
).enableRLS();

export const lessons = pgTable("lessons", {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    read_content: text("read_content"),
    prerequisites: jsonb("prerequisites")
        .$type<string[]>()
        .notNull()
        .default([]),
}).enableRLS();

export const topic_lessons = pgTable(
    "topic_lessons",
    {
        lesson_id: text("lesson_id")
            .notNull()
            .references(() => lessons.id),
        course_id: text("course_id").notNull(),
        topic_id: text("topic_id").notNull(),
        index: integer("index").notNull(),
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
    id: text("id").primaryKey(),
    prompt: text("prompt").notNull(),
    marks: integer("marks").notNull().default(1),
    answers: jsonb("answers").$type<string[]>().notNull().default([]),
    hint: text("hint"),
    explanation: text("explanation"),
}).enableRLS();

export const cloze_questions = pgTable("nanostudy_cloze_questions", {
    id: text("id").primaryKey(),
    prompt: text("prompt").notNull(),
    marks: integer("marks").notNull().default(1),
    answers: jsonb("answers").$type<string[][]>().notNull().default([]),
    hint: text("hint"),
    explanation: text("explanation"),
}).enableRLS();

export const maths_questions = pgTable("nanostudy_maths_questions", {
    id: text("id").primaryKey(),
    prompt: text("prompt").notNull(),
    marks: integer("marks").notNull().default(1),
    constrained: jsonb("constrained")
        .$type<ConstrainedVariable[]>()
        .notNull()
        .default([]),
    derived: jsonb("derived").$type<DerivedVariable[]>().notNull().default([]),
    constraints: jsonb("constraints").$type<string[]>().notNull().default([]),
    answers: jsonb("answers").$type<string[]>().notNull().default([]),
    hint: text("hint"),
    explanation: text("explanation"),
    marking_type: text("marking_type"),
}).enableRLS();

export const multistep_questions = pgTable("nanostudy_multistep_questions", {
    id: text("id").primaryKey(),
    prompt: text("prompt").notNull(),
}).enableRLS();

export const multistep_question_parts = pgTable(
    "nanostudy_multistep_question_parts",
    {
        multistep_id: text("multistep_id")
            .notNull()
            .references(() => multistep_questions.id),
        part_question_id: text("part_question_id").notNull(),
        index: integer("index").notNull(),
    },
    (table) => [primaryKey({ columns: [table.multistep_id, table.index] })],
).enableRLS();

export const multimaths_questions = pgTable("nanostudy_multimaths_questions", {
    id: text("id").primaryKey(),
    prompt: text("prompt").notNull(),
    constrained: jsonb("constrained")
        .$type<ConstrainedVariable[]>()
        .notNull()
        .default([]),
    derived: jsonb("derived").$type<DerivedVariable[]>().notNull().default([]),
    constraints: jsonb("constraints").$type<string[]>().notNull().default([]),
}).enableRLS();

export const multimaths_question_parts = pgTable(
    "nanostudy_multimaths_question_parts",
    {
        multimaths_id: text("multimaths_id")
            .notNull()
            .references(() => multimaths_questions.id),
        part_question_id: text("part_question_id").notNull(),
        variable_mapping: jsonb("variable_mapping")
            .$type<Record<string, string>>()
            .notNull()
            .default({}),
        index: integer("index").notNull(),
    },
    (table) => [primaryKey({ columns: [table.multimaths_id, table.index] })],
).enableRLS();

export const lesson_questions = pgTable(
    "nanostudy_lesson_questions",
    {
        lesson_id: text("lesson_id")
            .notNull()
            .references(() => lessons.id),
        question_id: text("question_id").notNull(),
        index: integer("index").notNull(),
    },
    (table) => [primaryKey({ columns: [table.lesson_id, table.question_id] })],
).enableRLS();

export const users = pgTable(
    "nanostudy_users",
    {
        id: integer("id").generatedAlwaysAsIdentity(),
        username: text("username").notNull(),
        password_hash: text("password_hash").notNull(),
        admin: boolean("admin").notNull().default(false),
    },
    (table) => [
        unique().on(table.id, table.username),
        primaryKey({ columns: [table.id] }),
    ],
).enableRLS();

export const user_sessions = pgTable(
    "nanostudy_user_sessions",
    {
        user_id: integer("user_id").notNull(),
        token: text("token").notNull(),
        expiration: bigint("expiration", { mode: "number" }).notNull(),
    },
    (table) => [primaryKey({ columns: [table.user_id, table.token] })],
).enableRLS();

export const user_courses = pgTable(
    "nanostudy_user_courses",
    {
        user_id: integer("user_id").notNull(),
        course_id: text("course_id").notNull(),
    },
    (table) => [primaryKey({ columns: [table.user_id, table.course_id] })],
).enableRLS();

export const test_logs = pgTable("nanostudy_test_logs", {
    attempt_id: integer("attempt_id").generatedAlwaysAsIdentity(),
    user_id: integer("user_id").notNull(),
    lesson_id: text("lesson_id").notNull(),
    marks: integer("marks").notNull(),
    max_marks: integer("max_marks").notNull(),
    date: timestamp("date", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const test_question_logs = pgTable("nanostudy_test_question_logs", {
    attempt_id: integer("attempt_id").generatedAlwaysAsIdentity(),
    user_id: integer("user_id").notNull(),
    question_id: text("question_id").notNull(),
    marks: integer("marks").notNull(),
    max_marks: integer("max_marks").notNull(),
    answer_attempt: text("answer_attempt"),
    steps: jsonb("steps").$type<
        {
            question_id: string;
            marks: number;
            max_marks: number;
            answer_attempt: string | null;
            steps: any;
        }[]
    >(),
    date: timestamp("date", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const review_schedule = pgTable(
    "nanostudy_review_schedule",
    {
        user_id: integer("user_id").notNull(),
        question_id: text("question_id").notNull(),
        due: timestamp("due", { withTimezone: true }).notNull(),
        stability: doublePrecision("stability").notNull().default(0),
        stability_fast: doublePrecision("stability_fast").notNull().default(0),
        difficulty: doublePrecision("difficulty").notNull().default(0),
        scheduled_days: doublePrecision("scheduled_days").notNull().default(0),
        learning_step: integer("learning_step").notNull().default(0),
        reps: integer("reps").notNull().default(0),
        lapses: integer("lapses").notNull().default(0),
        state: integer("state").notNull().default(0), // 0=New, 1=Learning, 2=Review, 3=Relearning
        schedule_status: text("schedule_status").notNull().default("new"),
        last_review_at: timestamp("last_review_at", { withTimezone: true }),
    },
    (table) => [primaryKey({ columns: [table.user_id, table.question_id] })],
).enableRLS();
