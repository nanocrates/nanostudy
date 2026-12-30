import { createHash } from "crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { basename, extname, join, relative, resolve } from "path";
import { config } from "dotenv";
import { and, eq, getTableColumns, inArray, or } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import JSON5 from "json5";

import * as schema from "../src/lib/server/db/schema";

config({ path: ".env" });

if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is missing from environment.");
    process.exit(1);
}

const client = postgres(process.env.DATABASE_URL),
 db = drizzle({ client, schema }),

 BATCH_SIZE = 500,
 DEFAULT_CONTENT_DIR = "nanostudy-content/curriculum",
 IGNORED_NAMES = new Set([
    "node_modules",
    "assets",
    "images",
    "media",
    "static",
]),
 QUESTION_TYPES = new Set([
    "basic",
    "cloze",
    "maths",
    "multistep",
    "multimaths",
]),

 TABLE_ORDER = [
    "courses",
    "course_topics",
    "lessons",
    "topic_lessons",
    "basic_questions",
    "cloze_questions",
    "maths_questions",
    "multistep_questions",
    "multimaths_questions",
    "multistep_question_parts",
    "multimaths_question_parts",
    "lesson_questions",
] as const;

type TableName = (typeof TABLE_ORDER)[number];

interface CLIOptions {
    targetPath: string;
    dryRun: boolean;
    noPrune: boolean;
}

function parseArgs(): CLIOptions {
    const args = process.argv.slice(2);
    let target = DEFAULT_CONTENT_DIR,
     dryRun = false,
     noPrune = false;

    for (const arg of args) {
        if (arg === "--dry-run") {dryRun = true;}
        else if (arg === "--no-prune") {noPrune = true;}
        else if (!arg.startsWith("-")) {target = arg;}
    }

    return {
        dryRun,
        noPrune,
        targetPath: resolve(process.cwd(), target),
    };
}

function isIgnored(name: string): boolean {
    return (
        name.startsWith(".") ||
        name.startsWith("_") ||
        IGNORED_NAMES.has(name.toLowerCase())
    );
}

function readJson5(filePath: string): any {
    try {
        return JSON5.parse(readFileSync(filePath, "utf8"));
    } catch (error: any) {
        throw new Error(
            `Failed to parse JSON5 at ${relative(process.cwd(), filePath)}: ${error.message}`,
        );
    }
}

function naturalSort(a: string, b: string): number {
    return a.localeCompare(b, undefined, {
        numeric: true,
        sensitivity: "base",
    });
}

function humaniseSlug(slug: string): string {
    return slug
        .replace(/^\d+[-_]/, "")
        .split(/[-_]+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

function listVisibleEntries(dirPath: string): string[] {
    if (!existsSync(dirPath) || !statSync(dirPath).isDirectory()) {return [];}
    return readdirSync(dirPath)
        .filter((entry) => !isIgnored(entry))
        .sort(naturalSort);
}

function loadQuestionsFromDir(dirPath: string): any[] {
    const entries = listVisibleEntries(dirPath),
     loaded: any[] = [];

    for (const entry of entries) {
        const fullPath = join(dirPath, entry),
         stat = statSync(fullPath);

        if (stat.isDirectory()) {
            loaded.push(...loadQuestionsFromDir(fullPath));
        } else if (stat.isFile() && extname(entry) === ".json5") {
            const parsed = readJson5(fullPath);
            if (Array.isArray(parsed)) {
                loaded.push(...parsed);
            } else if (Array.isArray(parsed?.questions)) {
                loaded.push(...parsed.questions);
            } else if (parsed && typeof parsed === "object") {
                loaded.push({ id: basename(entry, ".json5"), ...parsed });
            }
        }
    }

    return loaded;
}

function mergeOrderedCollection<T extends Record<string, any>>(
    orderSpec: any[] | undefined,
    discoveredMap: Map<string, T>,
    getId: (item: T) => string,
    createFromSlug?: (slug: string) => T,
): T[] {
    const result: T[] = [],
     seen = new Set<string>();

    if (Array.isArray(orderSpec)) {
        for (const entry of orderSpec) {
            if (typeof entry === "string") {
                const discovered = discoveredMap.get(entry);
                if (discovered) {
                    result.push(discovered);
                    seen.add(entry);
                    seen.add(getId(discovered));
                } else if (createFromSlug) {
                    const created = createFromSlug(entry);
                    result.push(created);
                    seen.add(entry);
                    seen.add(getId(created));
                } else {
                    throw new Error(
                        `Referenced missing item "${entry}" in index.json5 ordering.`,
                    );
                }
            } else if (entry && typeof entry === "object") {
                const entryId = getId(entry as T),
                 discovered = entryId
                    ? discoveredMap.get(entryId)
                    : undefined,
                 merged = discovered
                    ? { ...discovered, ...entry }
                    : (entry as T);
                result.push(merged);
                if (entryId) {seen.add(entryId);}
            }
        }
    }

    const remainingKeys = [...discoveredMap.keys()]
        .filter((key) => {
            const item = discoveredMap.get(key)!;
            return !seen.has(key) && !seen.has(getId(item));
        })
        .sort(naturalSort);

    for (const key of remainingKeys) {
        const item = discoveredMap.get(key)!;
        result.push(item);
        seen.add(key);
        seen.add(getId(item));
    }

    return result;
}

function loadTopicFromDir(topicDir: string, folderName: string): any {
    const indexPath = join(topicDir, "index.json5"),
     topicIndex = existsSync(indexPath) ? readJson5(indexPath) : {},
     topicId = topicIndex.topic_id ?? topicIndex.id ?? folderName,

     questions = [
        ...(Array.isArray(topicIndex.questions) ? topicIndex.questions : []),
        ...loadQuestionsFromDir(join(topicDir, "questions")),
    ],

     discoveredLessons = new Map<string, any>();

    for (const entry of listVisibleEntries(topicDir)) {
        if (entry === "index.json5" || entry === "questions") {continue;}
        const fullPath = join(topicDir, entry);
        if (!statSync(fullPath).isFile() || extname(entry) !== ".json5")
            {continue;}

        const stem = basename(entry, ".json5"),
         rawLesson = readJson5(fullPath),
         lessonObj = {
            id: stem,
            title: humaniseSlug(stem),
            ...rawLesson,
        };

        discoveredLessons.set(stem, lessonObj);
        if (lessonObj.id !== stem) {
            discoveredLessons.set(lessonObj.id, lessonObj);
        }
    }

    const lessons = mergeOrderedCollection<any>(
        topicIndex.lessons,
        discoveredLessons,
        (l) => (typeof l === "string" ? l : l.id),
        (slug) => slug as any,
    );

    return {
        title: humaniseSlug(folderName),
        ...topicIndex,
        topic_id: topicId,
        questions,
        lessons,
    };
}

function loadCourseFromDir(courseDir: string, folderName: string): any {
    const indexPath = join(courseDir, "index.json5"),
     courseIndex = existsSync(indexPath) ? readJson5(indexPath) : {},
     courseId = courseIndex.id ?? folderName,

     questions = [
        ...(Array.isArray(courseIndex.questions) ? courseIndex.questions : []),
        ...loadQuestionsFromDir(join(courseDir, "questions")),
    ],

     discoveredTopics = new Map<string, any>();

    for (const entry of listVisibleEntries(courseDir)) {
        if (entry === "questions") {continue;}
        const fullPath = join(courseDir, entry);
        if (!statSync(fullPath).isDirectory()) {continue;}

        const topicObj = loadTopicFromDir(fullPath, entry);
        discoveredTopics.set(entry, topicObj);
        if (topicObj.topic_id !== entry) {
            discoveredTopics.set(topicObj.topic_id, topicObj);
        }
    }

    const topics = mergeOrderedCollection<any>(
        courseIndex.topics,
        discoveredTopics,
        (t) => t.topic_id ?? t.id,
    );

    return {
        title: humaniseSlug(folderName),
        ...courseIndex,
        id: courseId,
        questions,
        topics,
    };
}

function loadPayload(targetPath: string): any {
    if (!existsSync(targetPath)) {
        throw new Error(`Content path does not exist: ${targetPath}`);
    }

    if (statSync(targetPath).isFile()) {
        return readJson5(targetPath);
    }

    const indexPath = join(targetPath, "index.json5"),
     rootIndex = existsSync(indexPath) ? readJson5(indexPath) : {},

     questions = [
        ...(Array.isArray(rootIndex.questions) ? rootIndex.questions : []),
        ...loadQuestionsFromDir(join(targetPath, "questions")),
    ],

     lessons = Array.isArray(rootIndex.lessons)
        ? [...rootIndex.lessons]
        : [],
     lessonsDir = join(targetPath, "lessons");
    for (const entry of listVisibleEntries(lessonsDir)) {
        const fullPath = join(lessonsDir, entry);
        if (statSync(fullPath).isFile() && extname(entry) === ".json5") {
            const stem = basename(entry, ".json5"),
             rawLesson = readJson5(fullPath);
            lessons.push({ id: stem, title: humaniseSlug(stem), ...rawLesson });
        }
    }

    const discoveredCourses = new Map<string, any>();
    for (const entry of listVisibleEntries(targetPath)) {
        if (entry === "questions" || entry === "lessons") {continue;}
        const fullPath = join(targetPath, entry);
        if (!statSync(fullPath).isDirectory()) {continue;}

        const courseObj = loadCourseFromDir(fullPath, entry);
        discoveredCourses.set(entry, courseObj);
        if (courseObj.id !== entry) {
            discoveredCourses.set(courseObj.id, courseObj);
        }
    }

    const courses = mergeOrderedCollection<any>(
        rootIndex.courses,
        discoveredCourses,
        (c) => c.id,
    );

    return {
        courses,
        lessons,
        questions,
    };
}

function getPrimaryKeys(table: any): string[] {
    const tableConfig = getTableConfig(table),
     pks = tableConfig.columns
        .filter((c: any) => c.primary)
        .map((c: any) => c.name);
    tableConfig.primaryKeys.forEach((pk: any) => {
        pks.push(...pk.columns.map((c: any) => c.name));
    });
    return [...new Set(pks)];
}

function extractRow(table: any, raw: Record<string, any>): Record<string, any> {
    const cols = getTableColumns(table),
     row: Record<string, any> = {};

    for (const [key, col] of Object.entries(cols) as [string, any][]) {
        const rawVal = raw[key];

        if (rawVal !== undefined && rawVal !== null) {
            row[key] = rawVal;
        } else if (col.default !== undefined) {
            row[key] =
                typeof col.default === "function"
                    ? col.default()
                    : structuredClone(col.default);
        } else if (col.hasDefault && typeof col.defaultFn === "function") {
            row[key] = col.defaultFn();
        } else if (col.notNull) {
            if (col.dataType === "json") {
                row[key] = key === "variable_mapping" ? {} : [];
            } else {
                row[key] = rawVal ?? null;
            }
        } else {
            row[key] = null;
        }
    }
    return row;
}

function canonicalHash(obj: unknown): string {
    const stringifyDeterministic = (val: any): string => {
        if (val === null || typeof val !== "object") {return JSON.stringify(val);}
        if (Array.isArray(val))
            {return `[${val.map(stringifyDeterministic).join(",")}]`;}
        const sortedKeys = Object.keys(val).sort();
        return `{${sortedKeys.map((k) => `${JSON.stringify(k)}:${stringifyDeterministic(val[k])}`).join(",")}}`;
    };
    return createHash("sha256")
        .update(stringifyDeterministic(obj))
        .digest("hex");
}

const stores = new Map<
    TableName,
    Map<string, { row: Record<string, any>; hash: string }>
>(),
 registeredQuestionIds = new Set<string>(),
 referencedQuestionIds = new Set<string>(),
 registeredLessonIds = new Set<string>(),
 referencedLessonIds = new Set<string>();

function save(tableName: TableName, raw: Record<string, any>) {
    const table = schema[tableName] as any,
     row = extractRow(table, raw),
     pks = getPrimaryKeys(table);

    for (const pk of pks) {
        if (row[pk] === null || row[pk] === undefined || row[pk] === "") {
            throw new Error(
                `Missing primary key "${pk}" for table "${tableName}": ${JSON.stringify(raw)}`,
            );
        }
    }

    const key = pks.map((pk) => String(row[pk])).join(":::"),
     hash = canonicalHash(row);

    if (!stores.has(tableName)) {stores.set(tableName, new Map());}
    const tableStore = stores.get(tableName)!,

     existing = tableStore.get(key);
    if (existing && existing.hash !== hash) {
        throw new Error(
            `Conflicting duplicate definitions for "${tableName}" (${key}).`,
        );
    }

    tableStore.set(key, { hash, row });
}

function processQuestion(q: any, context = "root"): string {
    if (typeof q === "string") {
        referencedQuestionIds.add(q);
        return q;
    }

    if (!q || typeof q !== "object") {
        throw new Error(
            `Invalid question entry in ${context}: ${JSON.stringify(q)}`,
        );
    }

    if (!q.id || typeof q.id !== "string") {
        throw new Error(
            `Question missing string "id" in ${context}: ${JSON.stringify(q)}`,
        );
    }

    if (!q.type || !QUESTION_TYPES.has(q.type)) {
        throw new Error(
            `Invalid or missing question type "${q.type}" for "${q.id}" in ${context}`,
        );
    }

    const type = q.type as
        "basic" | "cloze" | "maths" | "multistep" | "multimaths";
    registeredQuestionIds.add(q.id);
    referencedQuestionIds.add(q.id);
    save(`${type}_questions`, q);

    if (Array.isArray(q.parts)) {
        if (type !== "multistep" && type !== "multimaths") {
            throw new Error(
                `Question "${q.id}" of type "${type}" cannot define "parts".`,
            );
        }

        q.parts.forEach((part: any, partIdx: number) => {
            let partQuestionId: string,
             variableMapping: any;

            if (typeof part === "string") {
                partQuestionId = part;
                referencedQuestionIds.add(part);
            } else if (
                part &&
                typeof part === "object" &&
                part.question !== undefined
            ) {
                partQuestionId = processQuestion(
                    part.question,
                    `${q.id}[part ${partIdx}]`,
                );
                variableMapping = part.variable_mapping;
            } else if (part && typeof part === "object") {
                const { variable_mapping, index, ...questionDef } = part;

                if (!questionDef.id || questionDef.id === q.id) {
                    questionDef.id = `${q.id}-part-${index ?? partIdx + 1}`;
                }

                partQuestionId = processQuestion(
                    questionDef,
                    `${q.id}[part ${partIdx}]`,
                );
                variableMapping = variable_mapping;
            } else {
                throw new Error(
                    `Invalid part at index ${partIdx} in "${q.id}"`,
                );
            }

            const partRow: Record<string, any> = {
                [`${type}_id`]: q.id,
                part_question_id: partQuestionId,
                index:
                    typeof part === "object" && part.index !== undefined
                        ? part.index
                        : partIdx,
            };

            if (variableMapping !== undefined) {
                partRow.variable_mapping = variableMapping;
            }

            save(`${type}_question_parts`, partRow);
        });
    }

    return q.id;
}

function processLesson(
    lesson: any,
    courseId?: string,
    topicId?: string,
    topicLessonIndex?: number,
): string {
    if (typeof lesson === "string") {
        referencedLessonIds.add(lesson);
        if (courseId && topicId) {
            save("topic_lessons", {
                course_id: courseId,
                index: topicLessonIndex,
                lesson_id: lesson,
                topic_id: topicId,
            });
        }
        return lesson;
    }

    if (!lesson?.id) {
        throw new Error(
            `Lesson missing "id" in ${courseId ?? "root"}/${topicId ?? "root"}`,
        );
    }

    registeredLessonIds.add(lesson.id);
    referencedLessonIds.add(lesson.id);
    save("lessons", lesson);

    if (courseId && topicId) {
        save("topic_lessons", {
            course_id: courseId,
            index: lesson.index !== undefined ? lesson.index : topicLessonIndex,
            lesson_id: lesson.id,
            topic_id: topicId,
        });
    }

    lesson.questions?.forEach((q: any, qIdx: number) => {
        const qId = processQuestion(q, `lesson:${lesson.id}`);
        save("lesson_questions", {
            index:
                typeof q === "object" && q.index !== undefined ? q.index : qIdx,
            lesson_id: lesson.id,
            question_id: qId,
        });
    });

    return lesson.id;
}

function processTopic(topic: any, courseId: string, topicIndex: number) {
    if (!topic?.topic_id) {
        throw new Error(`Topic missing "topic_id" in course "${courseId}"`);
    }

    topic.questions?.forEach((q: any) =>
        processQuestion(q, `topic:${topic.topic_id}`),
    );

    save("course_topics", {
        ...topic,
        course_id: courseId,
        index: topic.index ?? topicIndex,
        topic_id: topic.topic_id,
    });

    topic.lessons?.forEach((l: any, lIdx: number) =>
        processLesson(l, courseId, topic.topic_id, lIdx),
    );
}

function processCourse(course: any) {
    if (!course?.id) {
        throw new Error(`Course missing "id": ${JSON.stringify(course)}`);
    }

    course.questions?.forEach((q: any) =>
        processQuestion(q, `course:${course.id}`),
    );
    save("courses", course);
    course.topics?.forEach((t: any, tIdx: number) =>{ 
        processTopic(t, course.id, tIdx); },
    );
}

function validateReferences() {
    const missingLessons = [...referencedLessonIds].filter(
        (id) => !registeredLessonIds.has(id),
    );
    if (missingLessons.length > 0) {
        throw new Error(
            `Unresolved lesson references: ${missingLessons.join(", ")}`,
        );
    }

    const missingQuestions = [...referencedQuestionIds].filter(
        (id) => !registeredQuestionIds.has(id),
    );
    if (missingQuestions.length > 0) {
        throw new Error(
            `Unresolved question references: ${missingQuestions.join(", ")}`,
        );
    }

    for (const [, entry] of stores.get("lessons") ?? []) {
        const prereqs: string[] = entry.row.prerequisites ?? [];
        for (const prereq of prereqs) {
            if (!registeredLessonIds.has(prereq)) {
                throw new Error(
                    `Lesson "${entry.row.id}" has unknown prerequisite "${prereq}".`,
                );
            }
        }
    }
}

function normalizePayload(payload: any) {
    payload.questions?.forEach((q: any) => processQuestion(q, "root"));
    payload.lessons?.forEach((l: any) => processLesson(l));
    payload.courses?.forEach(processCourse);
    validateReferences();
}

async function computeDiff(
    table: any,
    primaryKeys: string[],
    incomingItems: any[],
) {
    const dbRows = await db.select().from(table),
     getKey = (item: any) =>
        primaryKeys.map((pk) => String(item[pk])).join(":::"),

     dbMap = new Map(dbRows.map((r: any) => [getKey(r), r])),
     incomingMap = new Map(incomingItems.map((i: any) => [getKey(i), i])),

     toInsert: any[] = [],
     toUpdate: any[] = [];
    let skipped = 0;

    for (const [key, incomingItem] of incomingMap.entries()) {
        const existing = dbMap.get(key);
        if (!existing) {
            toInsert.push(incomingItem);
        } else if (
            canonicalHash(existing) ===
            canonicalHash({ ...existing, ...incomingItem })
        ) {
            skipped++;
        } else {
            toUpdate.push(incomingItem);
        }
    }

    const toDelete = dbRows.filter((r: any) => !incomingMap.has(getKey(r)));
    return { skipped, toDelete, toInsert, toUpdate };
}

async function applyUpserts(
    tx: any,
    tableName: TableName,
    table: any,
    primaryKeys: string[],
    toInsert: any[],
    toUpdate: any[],
) {
    for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
        await tx.insert(table).values(toInsert.slice(i, i + BATCH_SIZE));
    }

    for (const item of toUpdate) {
        const where = and(...primaryKeys.map((pk) => eq(table[pk], item[pk])));
        await tx.update(table).set(item).where(where);
    }

    if (toInsert.length > 0 || toUpdate.length > 0) {
        console.log(
            `[${tableName}] Upserts -> Inserted: ${toInsert.length} | Updated: ${toUpdate.length}`,
        );
    }
}

async function applyDeletions(
    tx: any,
    tableName: TableName,
    table: any,
    primaryKeys: string[],
    toDelete: any[],
) {
    if (toDelete.length === 0) {return;}

    if (primaryKeys.length === 1) {
        const pk = primaryKeys[0],
         deleteIds = toDelete.map((item) => item[pk]);
        for (let i = 0; i < deleteIds.length; i += BATCH_SIZE) {
            await tx
                .delete(table)
                .where(inArray(table[pk], deleteIds.slice(i, i + BATCH_SIZE)));
        }
    } else {
        for (let i = 0; i < toDelete.length; i += BATCH_SIZE) {
            const chunk = toDelete.slice(i, i + BATCH_SIZE),
             conditions = chunk.map((item) =>
                and(...primaryKeys.map((pk) => eq(table[pk], item[pk]))),
            );
            await tx.delete(table).where(or(...conditions));
        }
    }

    console.log(
        `[${tableName}] Prune -> Deleted: ${toDelete.length} removed items`,
    );
}

async function runSync() {
    const startTime = Date.now(),
     options = parseArgs();

    console.log(`Loading content from ${options.targetPath}...`);
    const payload = loadPayload(options.targetPath);
    normalizePayload(payload);

    console.log("Calculating diffs against database...\n");

    const diffs = new Map<
        TableName,
        { toInsert: any[]; toUpdate: any[]; toDelete: any[]; skipped: number }
    >();
    let totalChanges = 0;

    for (const tableName of TABLE_ORDER) {
        const table = schema[tableName],
         primaryKeys = getPrimaryKeys(table),
         incomingItems = [...stores.get(tableName)?.values() || []].map((v) => v.row),

         diff = await computeDiff(table, primaryKeys, incomingItems);
        diffs.set(tableName, diff);

        const pruneCount = options.noPrune ? 0 : diff.toDelete.length;
        totalChanges +=
            diff.toInsert.length + diff.toUpdate.length + pruneCount;

        console.log(
            `[${tableName}] Unchanged: ${diff.skipped} | Insert: ${diff.toInsert.length} | Update: ${diff.toUpdate.length} | Delete: ${pruneCount}`,
        );
    }

    if (options.dryRun) {
        console.log(
            `\nDry run complete (${totalChanges} pending changes). No database writes executed.`,
        );
        await client.end();
        return;
    }

    if (totalChanges === 0) {
        console.log(
            `\nDatabase already up to date (${((Date.now() - startTime) / 1000).toFixed(2)}s).`,
        );
        await client.end();
        return;
    }

    await db.transaction(async (tx) => {
        console.log("\nApplying insertions and updates (Top-Down)...");
        for (const tableName of TABLE_ORDER) {
            const table = schema[tableName],
             primaryKeys = getPrimaryKeys(table),
             { toInsert, toUpdate } = diffs.get(tableName)!;
            await applyUpserts(
                tx,
                tableName,
                table,
                primaryKeys,
                toInsert,
                toUpdate,
            );
        }

        if (!options.noPrune) {
            console.log("\nPruning removed entities (Bottom-Up)...");
            for (const tableName of [...TABLE_ORDER].reverse()) {
                const table = schema[tableName],
                 primaryKeys = getPrimaryKeys(table),
                 { toDelete } = diffs.get(tableName)!;
                await applyDeletions(
                    tx,
                    tableName,
                    table,
                    primaryKeys,
                    toDelete,
                );
            }
        }
    });

    console.log(
        `\nSync finished successfully in ${((Date.now() - startTime) / 1000).toFixed(2)}s.`,
    );
    await client.end();
}

runSync().catch(async (error) => {
    console.error("\nSync failed:", error instanceof Error ? error.message : error);
    await client.end();
    process.exit(1);
});
