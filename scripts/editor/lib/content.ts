import {
    existsSync, mkdirSync, readFileSync, readdirSync,
    rmSync, statSync, unlinkSync, writeFileSync,
} from "fs";
import { basename, dirname, extname, join } from "path";
import JSON5 from "json5";

export const CONTENT_DIR = process.env.CONTENT_DIR ?? "nanostudy-content/curriculum";

export interface FileNode {
    type: "dir" | "file";
    name: string;
    path: string;
    children?: FileNode[];
}

const IGNORED = new Set(["node_modules", "assets", "images", "media", "static"]);

export function isIgnored(name: string): boolean {
    return name.startsWith(".") || name.startsWith("_") || IGNORED.has(name.toLowerCase());
}

export function buildTree(rootPath: string): FileNode[] {
    if (!existsSync(rootPath)) {return [];}
    const entries = readdirSync(rootPath)
        .filter((e) => !isIgnored(e))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
     nodes: FileNode[] = [];
    for (const entry of entries) {
        const fullPath = join(rootPath, entry),
         stat = statSync(fullPath);
        if (stat.isDirectory()) {
            nodes.push({ children: buildTree(fullPath), name: entry, path: fullPath, type: "dir" });
        } else if (extname(entry) === ".json5") {
            nodes.push({ name: entry, path: fullPath, type: "file" });
        }
    }
    return nodes;
}

export function readJson5(filePath: string): any {
    return JSON5.parse(readFileSync(filePath, "utf8"));
}

export function formatJson5(val: any): string {
    return `${formatValue(val, 0)  }\n`;
}

function formatValue(val: any, level: number): string {
    const pad = "    ".repeat(level),
     padInner = "    ".repeat(level + 1);

    if (val === null || val === undefined) {return "null";}
    if (typeof val === "string") {return JSON.stringify(val);}
    if (typeof val === "number" || typeof val === "boolean") {return String(val);}

    if (Array.isArray(val)) {
        if (val.length === 0) {return "[]";}
        const inlineParts = val.map((v) => formatValue(v, level + 1).trim()),
         inline = `[${inlineParts.join(", ")},]`;
        if (inline.length <= 60) {return inline;}
        return (
            `[\n${ 
            val.map((v) => `${padInner}${formatValue(v, level + 1)},`).join("\n") 
            }\n${ 
            pad 
            }]`
        );
    }

    if (typeof val === "object") {
        const keys = Object.keys(val).filter((k) => val[k] !== undefined);
        if (keys.length === 0) {return "{}";}
        const inlineParts = keys.map(
            (k) => `${JSON.stringify(k)}: ${formatValue(val[k], level + 1).trim()}`,
        ),
         inline = `{ ${inlineParts.join(", ")}, }`;
        if (inline.length <= 80) {return inline;}
        return (
            `{\n${ 
            keys
                .map((k) => `${padInner}${JSON.stringify(k)}: ${formatValue(val[k], level + 1)},`)
                .join("\n") 
            }\n${ 
            pad 
            }}`
        );
    }

    return String(val);
}

export function writeJson5(filePath: string, data: any): void {
    const dir = dirname(filePath);
    if (!existsSync(dir)) {mkdirSync(dir, { recursive: true });}
    writeFileSync(filePath, formatJson5(data), "utf8");
}

export function humaniseSlug(slug: string): string {
    return slug
        .replace(/^\d+[-_]/, "")
        .split(/[-_]+/)
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
}

export function slugify(title: string): string {
    return title
        .toLowerCase()
        .trim()
        .replaceAll(/[^a-z0-9]+/g, "-")
        .replaceAll(/^-+|-+$/g, "");
}

export function uniqueSlug(dir: string, base: string): string {
    let slug = base || "untitled",
     i = 1;
    while (
        existsSync(join(dir, slug)) ||
        existsSync(join(dir, `${slug}.json5`))
    ) {
        slug = `${base}-${i++}`;
    }
    return slug;
}

export function deletePath(path: string): void {
    if (!existsSync(path)) {return;}
    const stat = statSync(path);
    if (stat.isDirectory()) {rmSync(path, { recursive: true, force: true });}
    else {unlinkSync(path);}
}

export function registerLessonInTopicIndex(topicDir: string, lessonId: string): void {
    const indexPath = join(topicDir, "index.json5");
    let data: any = { title: humaniseSlug(basename(topicDir)) };
    if (existsSync(indexPath)) {data = readJson5(indexPath);}
    if (!Array.isArray(data.lessons)) {data.lessons = [];}
    if (!data.lessons.includes(lessonId)) {data.lessons.push(lessonId);}
    writeJson5(indexPath, data);
}

export function registerTopicInCourseIndex(courseDir: string, topicId: string): void {
    const indexPath = join(courseDir, "index.json5");
    let data: any = { id: basename(courseDir), title: humaniseSlug(basename(courseDir)) };
    if (existsSync(indexPath)) {data = readJson5(indexPath);}
    if (!Array.isArray(data.topics)) {data.topics = [];}
    if (!data.topics.includes(topicId)) {data.topics.push(topicId);}
    writeJson5(indexPath, data);
}

export function splitTopicIndex(topicDir: string): number {
    const indexPath = join(topicDir, "index.json5");
    if (!existsSync(indexPath)) {return 0;}
    const data = readJson5(indexPath);
    if (!Array.isArray(data.lessons)) {return 0;}

    let count = 0;
    const newLessons: any[] = [];
    for (const l of data.lessons) {
        if (typeof l === "string") {
            newLessons.push(l);
            continue;
        }
        if (l && typeof l === "object" && l.id) {
            const filePath = join(topicDir, `${l.id}.json5`);
            if (!existsSync(filePath)) {
                const { id, index, ...rest } = l;
                writeJson5(filePath, rest);
                count++;
            }
            newLessons.push(l.id);
        }
    }
    if (count > 0) {
        data.lessons = newLessons;
        writeJson5(indexPath, data);
    }
    return count;
}

export function splitCourseIndex(courseDir: string): number {
    const indexPath = join(courseDir, "index.json5");
    if (!existsSync(indexPath)) {return 0;}
    const data = readJson5(indexPath);
    if (!Array.isArray(data.topics)) {return 0;}

    let count = 0;
    const newTopics: any[] = [];
    for (const t of data.topics) {
        if (typeof t === "string") {
            newTopics.push(t);
            continue;
        }
        if (t && typeof t === "object" && (t.id || t.topic_id)) {
            const id = t.id ?? t.topic_id,
             topicDir = join(courseDir, id);
            if (!existsSync(topicDir)) {
                mkdirSync(topicDir, { recursive: true });
                const { id: _i, topic_id: _ti, index, ...rest } = t;
                writeJson5(join(topicDir, "index.json5"), { ...rest, topic_id: id });
                count++;
            }
            newTopics.push(id);
        }
    }
    if (count > 0) {
        data.topics = newTopics;
        writeJson5(indexPath, data);
    }
    return count;
}

export const QUESTION_TYPES = ["basic", "cloze", "maths", "multistep", "multimaths"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export function makeQuestionTemplate(type: QuestionType, baseId: string, existingCount: number): any {
    const id = `${baseId}-q${existingCount + 1}`,
     base = { explanation: "", hint: "", id, marks: 1, prompt: "", type };
    switch (type) {
        case "basic": {
            return { ...base, answers: [] };
        }
        case "cloze": {
            return { ...base, answers: [[]] };
        }
        case "maths": {
            return { ...base, constrained: [], derived: [], constraints: [], answers: [], marking_type: null };
        }
        case "multistep": {
            return { ...base, parts: [] };
        }
        case "multimaths": {
            return { ...base, constrained: [], derived: [], constraints: [], parts: [] };
        }
    }
}

export function addQuestionTemplate(lessonPath: string, type: QuestionType): any {
    const data = readJson5(lessonPath);
    if (!Array.isArray(data.questions)) {data.questions = [];}
    const baseId = basename(lessonPath, ".json5"),
     template = makeQuestionTemplate(type, baseId, data.questions.length);
    data.questions.push(template);
    writeJson5(lessonPath, data);
    return template;
}
