import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "fs";
import { basename, dirname, extname, join, relative, resolve } from "path";
import { spawn } from "child_process";
import blessed from "blessed";
import JSON5 from "json5";

type QuestionType = "basic" | "cloze" | "maths" | "multistep" | "multimaths";
type Level = "courses" | "topics" | "lessons" | "questions" | "parts";
type ThemeName = "ocean" | "forest" | "amber" | "violet";
type ViewMode =
    | "browse"
    | "editor"
    | "prompt"
    | "picker"
    | "orphans"
    | "validator"
    | "settings"
    | "ai"
    | "bulk"
    | "log"
    | "diff"
    | "help"
    | "jump";

interface ConstrainedVar {
    name: string;
    type?: string;
    min: number;
    max: number;
    step?: number;
    exclude: number[];
}

interface DerivedVar {
    name: string;
    type?: string;
    expression: string;
}

interface PartEntry {
    question: Question;
    inline: boolean;
    variable_mapping?: Record<string, string>;
    index?: number;
}

interface Question {
    id: string;
    type: QuestionType;
    prompt: string;
    marks: number;
    hint: string;
    explanation: string;
    marking_type?: string;
    answers?: string[] | string[][];
    constrained: ConstrainedVar[];
    derived: DerivedVar[];
    constraints: string[];
    parts?: Array<string | (Partial<Question> & { question?: string | Partial<Question>; variable_mapping?: Record<string, string>; index?: number })>;
}

interface Lesson {
    id: string;
    title: string;
    read_content: string;
    prerequisites: string[];
    questions: string[];
}

interface Topic {
    topic_id: string;
    title: string;
    lessons: string[];
    filePath: string;
}

interface Course {
    id: string;
    title: string;
    level: string;
    exam_board: string;
    grade_scale: string;
    topics: Topic[];
    dirPath: string;
    indexPath: string;
}

interface Settings {
    syncScript: string;
    autoSync: boolean;
    autoGit: boolean;
    autoPush: boolean;
    noPrune: boolean;
    debounceMs: number;
    confirmDelete: boolean;
    defaultQuestionType: QuestionType;
    defaultMarks: number;
    defaultVarMin: number;
    defaultVarMax: number;
    defaultVarStep: number;
    aiProvider: "gemini" | "openai";
    aiModel: string;
    aiBaseUrl: string;
    aiMaxTokens: number;
    aiTimeoutMs: number;
    aiThinkingBudget: number;
    aiTemperature: number;
    theme: ThemeName;
}

interface Theme {
    bg: string;
    surface: string;
    fg: string;
    muted: string;
    border: string;
    accent: string;
    accentBg: string;
    accentFg: string;
    headerBg: string;
    headerFg: string;
    ok: string;
    warn: string;
    err: string;
    badgeBasic: string;
    badgeCloze: string;
    badgeMaths: string;
    badgeMulti: string;
}

interface EditorField {
    key: string;
    label: string;
    kind: "text" | "number" | "multiline" | "enum" | "bool" | "action";
    value: string;
    cursor: number;
    scrollX: number;
    scrollY: number;
    height: number;
    options?: string[];
    allowVars?: boolean;
    help?: string;
    onAction?: () => void;
}

interface PendingChange {
    action: string;
    scope: string;
    target: string;
}

interface UndoEntry {
    label: string;
    apply: () => void;
}

interface ValidationIssue {
    severity: "error" | "warn" | "info";
    scope: string;
    message: string;
    jump?: () => void;
}

interface OrphanItem {
    kind: "lesson" | "question";
    id: string;
    title: string;
    note: string;
    selected: boolean;
}

interface JumpItem {
    label: string;
    detail: string;
    run: () => void;
}

interface PickerItem {
    id: string;
    label: string;
    selected: boolean;
}

const THEMES: Record<ThemeName, Theme> = {
    ocean: {
        bg: "#0e151d",
        surface: "#131d27",
        fg: "#e6edf3",
        muted: "#7d8b99",
        border: "#283c4f",
        accent: "#38bdf8",
        accentBg: "#0c4a6e",
        accentFg: "#f0f9ff",
        headerBg: "#0b2236",
        headerFg: "#e0f2fe",
        ok: "#4ade80",
        warn: "#facc15",
        err: "#f87171",
        badgeBasic: "#60a5fa",
        badgeCloze: "#c084fc",
        badgeMaths: "#34d399",
        badgeMulti: "#fbbf24",
    },
    forest: {
        bg: "#0e1612",
        surface: "#14201a",
        fg: "#e8f5e9",
        muted: "#7e9e8e",
        border: "#294035",
        accent: "#34d399",
        accentBg: "#065f46",
        accentFg: "#ecfdf5",
        headerBg: "#0b2a20",
        headerFg: "#d1fae5",
        ok: "#86efac",
        warn: "#fde047",
        err: "#fca5a5",
        badgeBasic: "#38bdf8",
        badgeCloze: "#f472b6",
        badgeMaths: "#34d399",
        badgeMulti: "#fbbf24",
    },
    amber: {
        bg: "#16120d",
        surface: "#1f1913",
        fg: "#fef3c7",
        muted: "#a6937c",
        border: "#423426",
        accent: "#f59e0b",
        accentBg: "#78350f",
        accentFg: "#fffbeb",
        headerBg: "#331f0a",
        headerFg: "#fde68a",
        ok: "#86efac",
        warn: "#fbbf24",
        err: "#f87171",
        badgeBasic: "#60a5fa",
        badgeCloze: "#e879f9",
        badgeMaths: "#4ade80",
        badgeMulti: "#fb923c",
    },
    violet: {
        bg: "#13101a",
        surface: "#1b1624",
        fg: "#ede9fe",
        muted: "#9586b0",
        border: "#392e50",
        accent: "#a78bfa",
        accentBg: "#4c1d95",
        accentFg: "#f5f3ff",
        headerBg: "#28164b",
        headerFg: "#ddd6fe",
        ok: "#4ade80",
        warn: "#facc15",
        err: "#fb7185",
        badgeBasic: "#38bdf8",
        badgeCloze: "#f472b6",
        badgeMaths: "#34d399",
        badgeMulti: "#fbbf24",
    },
};

function loadDotEnv() {
    const envPath = resolve(process.cwd(), ".env");
    if (!existsSync(envPath)) return;
    const raw = readFileSync(envPath, "utf-8");
    for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq <= 0) continue;
        const key = trimmed.slice(0, eq).trim();
        if (process.env[key] !== undefined) continue;
        let val = trimmed.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        process.env[key] = val;
    }
}

loadDotEnv();

const QUESTION_TYPES: QuestionType[] = ["basic", "cloze", "maths", "multistep", "multimaths"];
const MARKING_TYPES = ["", "cas", "exact", "equivalent", "numeric", "simplified", "expression"];
const IGNORED = new Set(["node_modules", "assets", "images", "media", "static"]);
const REPO_ROOT = resolve(process.cwd(), "nanostudy-content");
const CONTENT_DIR = join(REPO_ROOT, "curriculum");
const COURSES_DIR = join(CONTENT_DIR, "courses");
const LESSONS_DIR = join(CONTENT_DIR, "lessons");
const QUESTIONS_DIR = join(CONTENT_DIR, "questions");
const SETTINGS_PATH = join(REPO_ROOT, ".editor-settings.json5");
const AI_RAW_PATH = join(REPO_ROOT, ".ai-last-raw.txt");

const DEFAULT_SETTINGS: Settings = {
    syncScript: resolve(process.cwd(), "scripts/sync-content.ts"),
    autoSync: true,
    autoGit: true,
    autoPush: true,
    noPrune: false,
    debounceMs: 1400,
    confirmDelete: true,
    defaultQuestionType: "maths",
    defaultMarks: 1,
    defaultVarMin: -5,
    defaultVarMax: 5,
    defaultVarStep: 1,
    aiProvider: process.env.AI_PROVIDER === "openai" || (!process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY) ? "openai" : "gemini",
    aiModel: process.env.AI_MODEL ?? (process.env.AI_PROVIDER === "openai" ? "gpt-4o-mini" : "gemini-2.5-flash"),
    aiBaseUrl: process.env.AI_BASE_URL ?? "https://api.openai.com/v1",
    aiMaxTokens: 32768,
    aiTimeoutMs: 180000,
    aiThinkingBudget: -1,
    aiTemperature: 0.3,
    theme: "ocean",
};

const slug = (s: string) =>
    String(s ?? "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "untitled";

const humanise = (s: string) =>
    s
        .replace(/^\d+[-_]/, "")
        .split(/[-_]+/)
        .filter(Boolean)
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join(" ");

const natSort = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

const visible = (dir: string) =>
    existsSync(dir) && statSync(dir).isDirectory()
        ? readdirSync(dir)
              .filter((e) => !e.startsWith(".") && !e.startsWith("_") && !IGNORED.has(e.toLowerCase()))
              .sort(natSort)
        : [];

const esc = (s: unknown) =>
    String(s ?? "")
        .replace(/\{/g, "{open}")
        .replace(/\}/g, "{close}");

function escVars(text: unknown): string {
    const raw = String(text ?? "");
    return raw
        .split(/(\[\[[^[\]]+\]\])/g)
        .map((part) => {
            if (/^\[\[[^[\]]+\]\]$/.test(part)) {
                return `{${T.accent}-fg}{bold}${esc(part)}{/bold}{/}`;
            }
            return esc(part);
        })
        .join("");
}

function wrapText(text: string, width: number): string[] {
    const w = Math.max(8, width);
    const out: string[] = [];
    for (const para of text.split("\n")) {
        if (!para.length) {
            out.push("");
            continue;
        }
        let rest = para;
        while (rest.length > w) {
            let cut = rest.lastIndexOf(" ", w);
            if (cut <= 0) cut = w;
            out.push(rest.slice(0, cut));
            rest = rest.slice(cut).replace(/^ /, "");
        }
        out.push(rest);
    }
    return out;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

const trunc = (s: string, max: number) => (s.length <= max ? s : max <= 1 ? s.slice(0, max) : s.slice(0, max - 1) + "…");

function fmtJ5(val: any, indent = 0): string {
    const p = " ".repeat(indent);
    const n = " ".repeat(indent + 4);
    if (val === null || val === undefined) return "null";
    if (typeof val === "boolean") return String(val);
    if (typeof val === "number") return Number.isFinite(val) ? String(Object.is(val, -0) ? 0 : val) : "null";
    if (typeof val === "string") return JSON.stringify(val);
    if (Array.isArray(val)) {
        if (val.length === 0) return "[]";
        if (val.every((v) => v === null || typeof v !== "object")) {
            const compact = "[" + val.map((v) => fmtJ5(v, 0)).join(", ") + "]";
            if (compact.length < 72) return compact;
        }
        return `[\n${val.map((v) => `${n}${fmtJ5(v, indent + 4)},`).join("\n")}\n${p}]`;
    }
    const entries = Object.entries(val).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return "{}";
    return `{\n${entries
        .map(([k, v]) => `${n}${/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k)}: ${fmtJ5(v, indent + 4)},`)
        .join("\n")}\n${p}}`;
}

function writeJ5(path: string, data: any) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, fmtJ5(data) + "\n", "utf-8");
}

const loadErrors: string[] = [];

function readJ5Strict(path: string): any {
    return JSON5.parse(readFileSync(path, "utf-8"));
}

function readJ5<T = any>(path: string, fallback: T): T {
    if (!existsSync(path)) return fallback;
    try {
        return readJ5Strict(path);
    } catch (e: any) {
        loadErrors.push(`${relative(process.cwd(), path)}: ${e.message}`);
        return fallback;
    }
}

function extractPlaceholders(text: string): string[] {
    const out: string[] = [];
    const re = /\[\[([^\[\]]+)\]\]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text ?? "")) !== null) {
        const name = m[1].trim();
        if (name && !out.includes(name)) out.push(name);
    }
    return out;
}

function interpolate(text: string, env: Record<string, string>): string {
    return (text ?? "").replace(/\[\[([^\[\]]+)\]\]/g, (m, k) => {
        const key = String(k).trim();
        return Object.prototype.hasOwnProperty.call(env, key) ? env[key] : m;
    });
}

function gcd(a: number, b: number): number {
    let x = Math.abs(Math.round(a));
    let y = Math.abs(Math.round(b));
    while (y !== 0) {
        const t = y;
        y = x % y;
        x = t;
    }
    return x;
}

function evalExpr(rawExpr: string, env: Record<string, number>): number | boolean {
    const src = rawExpr.replace(/\[\[([^\[\]]+)\]\]/g, (_, k) => {
        const name = String(k).trim();
        const v = env[name];
        return Number.isFinite(v) ? `(${v})` : "NaN";
    });
    const tokens: Array<{ t: "num" | "id" | "op" | "lp" | "rp" | "comma"; v: string }> = [];
    let i = 0;
    while (i < src.length) {
        const c = src[i];
        if (/\s/.test(c)) {
            i++;
            continue;
        }
        if (c === "(") {
            tokens.push({ t: "lp", v: c });
            i++;
            continue;
        }
        if (c === ")") {
            tokens.push({ t: "rp", v: c });
            i++;
            continue;
        }
        if (c === ",") {
            tokens.push({ t: "comma", v: c });
            i++;
            continue;
        }
        const three = src.slice(i, i + 3);
        if (three === "===" || three === "!==") {
            tokens.push({ t: "op", v: three.slice(0, 2) });
            i += 3;
            continue;
        }
        const two = src.slice(i, i + 2);
        if (["==", "!=", "<=", ">=", "&&", "||", "**"].includes(two)) {
            tokens.push({ t: "op", v: two === "**" ? "^" : two });
            i += 2;
            continue;
        }
        if ("+-*/%^<>!".includes(c)) {
            tokens.push({ t: "op", v: c });
            i++;
            continue;
        }
        if (/[0-9.]/.test(c)) {
            let j = i;
            while (j < src.length && /[0-9.]/.test(src[j])) j++;
            tokens.push({ t: "num", v: src.slice(i, j) });
            i = j;
            continue;
        }
        if (/[a-zA-Z_]/.test(c)) {
            let j = i;
            while (j < src.length && /[a-zA-Z0-9_]/.test(src[j])) j++;
            tokens.push({ t: "id", v: src.slice(i, j) });
            i = j;
            continue;
        }
        return NaN;
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];

    const parseOr = (): number | boolean => {
        let left = parseAnd();
        while (peek()?.t === "op" && peek().v === "||") {
            next();
            const right = parseAnd();
            left = Boolean(left) || Boolean(right);
        }
        return left;
    };

    const parseAnd = (): number | boolean => {
        let left = parseEq();
        while (peek()?.t === "op" && peek().v === "&&") {
            next();
            const right = parseEq();
            left = Boolean(left) && Boolean(right);
        }
        return left;
    };

    const parseEq = (): number | boolean => {
        let left = parseRel();
        while (peek()?.t === "op" && (peek().v === "==" || peek().v === "!=")) {
            const op = next().v;
            const right = parseRel();
            left = op === "==" ? left === right : left !== right;
        }
        return left;
    };

    const parseRel = (): number | boolean => {
        let left = parseAdd();
        while (peek()?.t === "op" && ["<", "<=", ">", ">="].includes(peek().v)) {
            const op = next().v;
            const right = parseAdd();
            const a = Number(left);
            const b = Number(right);
            if (op === "<") left = a < b;
            else if (op === "<=") left = a <= b;
            else if (op === ">") left = a > b;
            else left = a >= b;
        }
        return left;
    };

    const parseAdd = (): number | boolean => {
        let left = parseMul();
        while (peek()?.t === "op" && (peek().v === "+" || peek().v === "-")) {
            const op = next().v;
            const right = parseMul();
            left = op === "+" ? Number(left) + Number(right) : Number(left) - Number(right);
        }
        return left;
    };

    const parseMul = (): number | boolean => {
        let left = parseUnary();
        while (peek()?.t === "op" && (peek().v === "*" || peek().v === "/" || peek().v === "%")) {
            const op = next().v;
            const right = parseUnary();
            const a = Number(left);
            const b = Number(right);
            if (op === "*") left = a * b;
            else if (op === "/") left = b === 0 ? NaN : a / b;
            else left = b === 0 ? NaN : a % b;
        }
        return left;
    };

    const parseUnary = (): number | boolean => {
        if (peek()?.t === "op" && ["+", "-", "!"].includes(peek().v)) {
            const op = next().v;
            const v = parseUnary();
            if (op === "-") return -Number(v);
            if (op === "!") return !v;
            return Number(v);
        }
        return parsePow();
    };

    const parsePow = (): number | boolean => {
        const base = parsePrimary();
        if (peek()?.t === "op" && peek().v === "^") {
            next();
            const exp = parseUnary();
            return Math.pow(Number(base), Number(exp));
        }
        return base;
    };

    const parsePrimary = (): number | boolean => {
        const tok = peek();
        if (!tok) return NaN;
        if (tok.t === "num") {
            next();
            return Number(tok.v);
        }
        if (tok.t === "id") {
            next();
            if (peek()?.t === "lp") {
                next();
                const args: number[] = [];
                if (peek()?.t !== "rp") {
                    args.push(Number(parseOr()));
                    while (peek()?.t === "comma") {
                        next();
                        args.push(Number(parseOr()));
                    }
                }
                if (peek()?.t === "rp") next();
                if (tok.v === "abs") return Math.abs(args[0] ?? NaN);
                if (tok.v === "sqrt") return Math.sqrt(args[0] ?? NaN);
                if (tok.v === "floor") return Math.floor(args[0] ?? NaN);
                if (tok.v === "ceil") return Math.ceil(args[0] ?? NaN);
                if (tok.v === "round") return Math.round(args[0] ?? NaN);
                if (tok.v === "min") return Math.min(...args);
                if (tok.v === "max") return Math.max(...args);
                if (tok.v === "gcd") return gcd(args[0] ?? 0, args[1] ?? 0);
                return NaN;
            }
            if (tok.v === "true") return true;
            if (tok.v === "false") return false;
            if (tok.v === "NaN") return NaN;
            return Object.prototype.hasOwnProperty.call(env, tok.v) ? env[tok.v] : NaN;
        }
        if (tok.t === "lp") {
            next();
            const v = parseOr();
            if (peek()?.t === "rp") next();
            return v;
        }
        return NaN;
    };

    try {
        const res = parseOr();
        return pos === tokens.length ? res : NaN;
    } catch {
        return NaN;
    }
}

function sampleVariables(
    q: Question,
    parent?: Question,
    mapping?: Record<string, string>,
): { env: Record<string, string>; nums: Record<string, number>; constraintOk: boolean; attempts: number } {
    const constrained = [...(parent?.constrained ?? []), ...(q.constrained ?? [])];
    const derived = [...(parent?.derived ?? []), ...(q.derived ?? [])];
    const constraints = [...(parent?.constraints ?? []), ...(q.constraints ?? [])];

    const buildOnce = () => {
        const nums: Record<string, number> = {};
        const env: Record<string, string> = {};
        for (const v of constrained) {
            const step = v.step && v.step > 0 ? v.step : 1;
            const excl = new Set(v.exclude ?? []);
            const pool: number[] = [];
            for (let x = v.min; x <= v.max + step * 1e-9; x += step) {
                const rounded = Number(x.toFixed(6));
                if (!excl.has(rounded)) pool.push(rounded);
                if (pool.length >= 1000) break;
            }
            const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)] : v.min;
            nums[v.name] = pick;
            env[v.name] = String(pick);
        }
        if (mapping) {
            for (const [target, source] of Object.entries(mapping)) {
                const val = env[source];
                if (val !== undefined) {
                    env[target] = val;
                    nums[target] = Number(val);
                }
            }
        }
        for (const d of derived) {
            const res = evalExpr(d.expression, nums);
            if (typeof res === "number" && Number.isFinite(res)) {
                const clean = Number(res.toFixed(6));
                nums[d.name] = clean;
                env[d.name] = String(clean);
            } else if (typeof res === "boolean") {
                env[d.name] = String(res);
            } else {
                env[d.name] = interpolate(d.expression, env);
            }
        }
        let ok = true;
        for (const c of constraints) {
            const r = evalExpr(c, nums);
            if (!r) {
                ok = false;
                break;
            }
        }
        return { env, nums, ok };
    };

    let last = buildOnce();
    for (let i = 1; i <= 100; i++) {
        if (last.ok) return { env: last.env, nums: last.nums, constraintOk: true, attempts: i };
        last = buildOnce();
    }
    return { env: last.env, nums: last.nums, constraintOk: last.ok, attempts: 100 };
}

function normaliseLatexSegment(src: string): string {
    let s = src;

    for (const env of ["pmatrix", "bmatrix", "vmatrix", "Bmatrix", "Vmatrix", "matrix", "cases", "align"]) {
        s = s.replace(new RegExp(`\\\\${env}\\s*\\{([^{}]*(?:\\{[^{}]*\\}[^{}]*)*)\\}`, "g"), `\\begin{${env}}$1\\end{${env}}`);
    }

    s = s.replace(/\\cr(?![a-zA-Z])/g, " \\\\ ");
    s = s.replace(/\\over(?![a-zA-Z])/g, " / ");
    s = s.replace(/\\choose(?![a-zA-Z])/g, " \\binom ");
    s = s.replace(/\\dbinom(?![a-zA-Z])/g, "\\binom");
    s = s.replace(/\\dfrac(?![a-zA-Z])/g, "\\frac");
    s = s.replace(/\\tfrac(?![a-zA-Z])/g, "\\frac");
    s = s.replace(/\\frac\s+(\d)\s*(\d)/g, "\\frac{$1}{$2}");
    s = s.replace(/\\sqrt\s+(\d|[a-zA-Z])(?![a-zA-Z0-9])/g, "\\sqrt{$1}");
    s = s.replace(/\\left\s*\|([^|]+)\\right\s*\|/g, "\\left|$1\\right|");
    s = s.replace(/\\abs\{([^{}]+)\}/g, "|$1|");
    s = s.replace(/\\norm\{([^{}]+)\}/g, "\\|$1\\|");
    s = s.replace(/\\vec\{([^{}]+)\}/g, "\\mathbf{$1}");
    s = s.replace(/\\mathbb\s*([A-Z])(?![a-zA-Z])/g, "\\mathbb{$1}");
    s = s.replace(/\\R(?![a-zA-Z])/g, "\\mathbb{R}");
    s = s.replace(/\\N(?![a-zA-Z])/g, "\\mathbb{N}");
    s = s.replace(/\\Z(?![a-zA-Z])/g, "\\mathbb{Z}");
    s = s.replace(/\\Q(?![a-zA-Z])/g, "\\mathbb{Q}");
    s = s.replace(/\\C(?![a-zA-Z])/g, "\\mathbb{C}");
    s = s.replace(/\\implies(?![a-zA-Z])/g, "\\Rightarrow");
    s = s.replace(/\\iff(?![a-zA-Z])/g, "\\Leftrightarrow");
    s = s.replace(/\\to(?![a-zA-Z])/g, "\\rightarrow");
    s = s.replace(/\\gets(?![a-zA-Z])/g, "\\leftarrow");
    s = s.replace(/\\ne(?![a-zA-Z])/g, "\\neq");
    s = s.replace(/\\le(?![a-zA-Z])/g, "\\leq");
    s = s.replace(/\\ge(?![a-zA-Z])/g, "\\geq");
    s = s.replace(/\\lt(?![a-zA-Z])/g, "<");
    s = s.replace(/\\gt(?![a-zA-Z])/g, ">");
    s = s.replace(/\\pm(?=[a-zA-Z])/g, "\\pm ");
    s = s.replace(/\\mp(?=[a-zA-Z])/g, "\\mp ");
    s = s.replace(/\\degree|\\deg(?![a-zA-Z])/g, "^{\\circ}");
    s = s.replace(/°/g, "^{\\circ}");
    s = s.replace(/×/g, "\\times ");
    s = s.replace(/÷/g, "\\div ");
    s = s.replace(/±/g, "\\pm ");
    s = s.replace(/≤/g, "\\leq ");
    s = s.replace(/≥/g, "\\geq ");
    s = s.replace(/≠/g, "\\neq ");
    s = s.replace(/π/g, "\\pi ");
    s = s.replace(/θ/g, "\\theta ");
    s = s.replace(/λ/g, "\\lambda ");
    s = s.replace(/∞/g, "\\infty");
    s = s.replace(/√\(([^)]+)\)/g, "\\sqrt{$1}");
    s = s.replace(/√(\d+|[a-zA-Z])/g, "\\sqrt{$1}");
    s = s.replace(/\*\*/g, "^");
    s = s.replace(/\s*\*\s*/g, " \\times ");
    s = s.replace(/\\times(?=[a-zA-Z])/g, "\\times ");
    s = s.replace(/\\cdot(?=[a-zA-Z])/g, "\\cdot ");
    s = s.replace(/\\div(?=[a-zA-Z])/g, "\\div ");
    s = s.replace(/\.\.\./g, "\\dots");
    s = s.replace(/<=/g, "\\leq ");
    s = s.replace(/>=/g, "\\geq ");
    s = s.replace(/!=/g, "\\neq ");
    s = s.replace(/\b(sin|cos|tan|sec|csc|cosec|cot|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|exp)\b(?<!\\(?:sin|cos|tan|sec|csc|cosec|cot|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|exp))/g, "\\$1");
    s = s.replace(/\\\\(sin|cos|tan|sec|csc|cosec|cot|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|exp)/g, "\\$1");
    s = s.replace(/ {2,}/g, " ");
    return s;
}

function normaliseLatex(text: string): string {
    if (!text) return text;
    return text.replace(/(\$\$[\s\S]*?\$\$|\$[^$]*\$)/g, (seg) => {
        if (seg.startsWith("$$")) return "$$" + normaliseLatexSegment(seg.slice(2, -2)) + "$$";
        return "$" + normaliseLatexSegment(seg.slice(1, -1)) + "$";
    });
}

function normaliseQ(raw: any, fallbackId = "question"): Question {
    const type: QuestionType = QUESTION_TYPES.includes(raw?.type) ? raw.type : "basic";
    const id = String(raw?.id ?? fallbackId);
    const constrained: ConstrainedVar[] = Array.isArray(raw?.constrained)
        ? raw.constrained.map((v: any) => ({
              name: String(v?.name ?? "x"),
              type: v?.type ? String(v.type) : "number",
              min: Number.isFinite(Number(v?.min)) ? Number(v.min) : -5,
              max: Number.isFinite(Number(v?.max)) ? Number(v.max) : 5,
              step: Number.isFinite(Number(v?.step)) && Number(v.step) > 0 ? Number(v.step) : 1,
              exclude: Array.isArray(v?.exclude) ? v.exclude.map(Number).filter(Number.isFinite) : [],
          }))
        : [];
    const derived: DerivedVar[] = Array.isArray(raw?.derived)
        ? raw.derived.map((v: any) => ({
              name: String(v?.name ?? "ans"),
              type: v?.type ? String(v.type) : "maths",
              expression: String(v?.expression ?? ""),
          }))
        : [];
    const constraints: string[] = Array.isArray(raw?.constraints) ? raw.constraints.map(String) : [];
    const out: Question = {
        id,
        type,
        prompt: String(raw?.prompt ?? ""),
        marks: Number.isFinite(Number(raw?.marks)) && Number(raw.marks) > 0 ? Number(raw.marks) : 1,
        hint: String(raw?.hint ?? ""),
        explanation: String(raw?.explanation ?? ""),
        ...(raw?.marking_type ? { marking_type: String(raw.marking_type) } : {}),
        constrained,
        derived,
        constraints,
    };
    if (type === "cloze") {
        out.answers = Array.isArray(raw?.answers)
            ? raw.answers.map((b: any) => (Array.isArray(b) ? b.map(String) : [String(b)]))
            : [];
    } else if (type === "basic" || type === "maths") {
        out.answers = Array.isArray(raw?.answers) ? raw.answers.map(String) : [];
    }
    if (type === "multimaths" || type === "multistep") {
        out.parts = Array.isArray(raw?.parts)
            ? raw.parts.map((p: any, i: number) => {
                  if (typeof p === "string") return p;
                  if (p && typeof p === "object" && p.question !== undefined) {
                      if (typeof p.question === "string") {
                          return {
                              question: p.question,
                              ...(p.variable_mapping ? { variable_mapping: { ...p.variable_mapping } } : {}),
                              ...(typeof p.index === "number" ? { index: p.index } : {}),
                          };
                      }
                      const inner = normaliseQ(p.question, `${id}-part-${i + 1}`);
                      return {
                          question: cleanQ(inner),
                          ...(p.variable_mapping ? { variable_mapping: { ...p.variable_mapping } } : {}),
                          ...(typeof p.index === "number" ? { index: p.index } : {}),
                      };
                  }
                  const { variable_mapping, index, ...rest } = p ?? {};
                  const inner = normaliseQ({ ...rest, id: rest?.id ?? `${id}-part-${i + 1}` }, `${id}-part-${i + 1}`);
                  return {
                      ...cleanQ(inner),
                      ...(variable_mapping && typeof variable_mapping === "object" ? { variable_mapping: { ...variable_mapping } } : {}),
                      ...(typeof index === "number" ? { index } : {}),
                  };
              })
            : [];
    }
    return out;
}

function cleanQ(q: Question): Record<string, any> {
    const out: Record<string, any> = {
        id: q.id,
        type: q.type,
        ...(q.marking_type ? { marking_type: q.marking_type } : {}),
        prompt: q.prompt ?? "",
    };
    if (q.marks && q.marks !== 1) out.marks = q.marks;
    if (q.constrained?.length) {
        out.constrained = q.constrained.map((v) => ({
            name: v.name,
            ...(v.type && v.type !== "number" ? { type: v.type } : {}),
            min: v.min,
            max: v.max,
            ...(v.step && v.step !== 1 ? { step: v.step } : {}),
            ...(v.exclude?.length ? { exclude: v.exclude } : {}),
        }));
    }
    if (q.derived?.length) {
        out.derived = q.derived.map((v) => ({
            name: v.name,
            ...(v.type && v.type !== "maths" ? { type: v.type } : {}),
            expression: v.expression,
        }));
    }
    if (q.constraints?.length) out.constraints = q.constraints;
    if (q.type === "multimaths" || q.type === "multistep") {
        if (q.hint) out.hint = q.hint;
        if (q.explanation) out.explanation = q.explanation;
        out.parts = q.parts ?? [];
    } else {
        out.hint = q.hint ?? "";
        out.explanation = q.explanation ?? "";
        out.answers = q.answers ?? [];
    }
    return out;
}

function getPartEntries(q: Question, qMap: Map<string, Question>): PartEntry[] {
    if (!q.parts) return [];
    const out: PartEntry[] = [];
    for (let i = 0; i < q.parts.length; i++) {
        const raw = q.parts[i];
        if (typeof raw === "string") {
            const linked = qMap.get(raw);
            if (linked) out.push({ question: linked, inline: false, index: i });
            else out.push({ question: normaliseQ({ id: raw, type: "maths", prompt: "(missing linked question)" }), inline: false, index: i });
        } else if (raw && typeof raw === "object" && raw.question !== undefined) {
            if (typeof raw.question === "string") {
                const linked = qMap.get(raw.question);
                out.push({
                    question: linked ?? normaliseQ({ id: raw.question, type: "maths", prompt: "(missing linked question)" }),
                    inline: false,
                    variable_mapping: raw.variable_mapping,
                    index: raw.index ?? i,
                });
            } else {
                out.push({
                    question: normaliseQ(raw.question, `${q.id}-part-${i + 1}`),
                    inline: true,
                    variable_mapping: raw.variable_mapping,
                    index: raw.index ?? i,
                });
            }
        } else if (raw && typeof raw === "object") {
            const { variable_mapping, index, ...rest } = raw;
            out.push({
                question: normaliseQ(rest, `${q.id}-part-${i + 1}`),
                inline: true,
                variable_mapping,
                index: index ?? i,
            });
        }
    }
    return out;
}

function setPartEntry(parent: Question, idx: number, updated: Question, mapping?: Record<string, string>) {
    if (!parent.parts) parent.parts = [];
    const cur = parent.parts[idx];
    if (typeof cur === "string") {
        questions.set(updated.id, updated);
        saveQuestionFile(updated);
        parent.parts[idx] = updated.id;
        return;
    }
    if (cur && typeof cur === "object" && cur.question !== undefined) {
        if (typeof cur.question === "string") {
            questions.set(updated.id, updated);
            saveQuestionFile(updated);
            parent.parts[idx] = {
                question: updated.id,
                ...(mapping && Object.keys(mapping).length ? { variable_mapping: mapping } : {}),
                ...(cur.index !== undefined ? { index: cur.index } : {}),
            };
        } else {
            parent.parts[idx] = {
                question: cleanQ(updated),
                ...(mapping && Object.keys(mapping).length ? { variable_mapping: mapping } : {}),
                ...(cur.index !== undefined ? { index: cur.index } : {}),
            };
        }
        return;
    }
    const obj: any = cleanQ(updated);
    if (mapping && Object.keys(mapping).length) obj.variable_mapping = mapping;
    if (cur && typeof cur === "object" && cur.index !== undefined) obj.index = cur.index;
    parent.parts[idx] = obj;
}

function loadSettings(): Settings {
    const raw = readJ5<Partial<Settings>>(SETTINGS_PATH, {});
    const merged: Settings = { ...DEFAULT_SETTINGS, ...raw };
    if (!(merged.theme in THEMES)) merged.theme = "ocean";
    if (!QUESTION_TYPES.includes(merged.defaultQuestionType)) merged.defaultQuestionType = "maths";
    return merged;
}

function saveSettings(s: Settings) {
    writeJ5(SETTINGS_PATH, s);
}

function loadQuestionsStore(): Map<string, Question> {
    mkdirSync(QUESTIONS_DIR, { recursive: true });
    const map = new Map<string, Question>();
    const walk = (dir: string) => {
        for (const f of visible(dir)) {
            const fp = join(dir, f);
            const st = statSync(fp);
            if (st.isDirectory()) walk(fp);
            else if (extname(f) === ".json5") {
                const stem = basename(f, ".json5");
                const raw = readJ5<any>(fp, null);
                if (!raw || typeof raw !== "object") continue;
                const q = normaliseQ({ id: raw.id ?? stem, ...raw }, stem);
                if (raw.id && raw.id !== stem) {
                    loadErrors.push(`Question ID mismatch: file ${stem}.json5 has id "${raw.id}"`);
                }
                map.set(q.id, q);
            }
        }
    };
    walk(QUESTIONS_DIR);
    return map;
}

function loadLessonsStore(): Map<string, Lesson> {
    mkdirSync(LESSONS_DIR, { recursive: true });
    const map = new Map<string, Lesson>();
    for (const f of visible(LESSONS_DIR)) {
        if (extname(f) !== ".json5") continue;
        const fp = join(LESSONS_DIR, f);
        const stem = basename(f, ".json5");
        const raw = readJ5<any>(fp, null);
        if (!raw || typeof raw !== "object") continue;
        const l: Lesson = {
            id: String(raw.id ?? stem),
            title: String(raw.title ?? humanise(stem)),
            read_content: String(raw.read_content ?? ""),
            prerequisites: Array.isArray(raw.prerequisites) ? raw.prerequisites.map(String) : [],
            questions: Array.isArray(raw.questions) ? raw.questions.map((x: any) => (typeof x === "string" ? x : String(x?.id ?? ""))) : [],
        };
        if (raw.id && raw.id !== stem) {
            loadErrors.push(`Lesson ID mismatch: file ${stem}.json5 has id "${raw.id}"`);
        }
        map.set(l.id, l);
    }
    return map;
}

function loadCoursesStore(): Course[] {
    mkdirSync(COURSES_DIR, { recursive: true });
    const rootIdx = readJ5<any>(join(CONTENT_DIR, "index.json5"), {});
    const dirs = visible(COURSES_DIR).filter((e) => statSync(join(COURSES_DIR, e)).isDirectory());
    const ordered = [
        ...(Array.isArray(rootIdx.courses) ? rootIdx.courses.map((x: any) => (typeof x === "string" ? x : String(x?.id ?? ""))).filter((id: string) => dirs.includes(id)) : []),
        ...dirs,
    ].filter((v, i, a) => v && a.indexOf(v) === i);

    return ordered.map((cDir) => {
        const dirPath = join(COURSES_DIR, cDir);
        const indexPath = join(dirPath, "index.json5");
        const cIdx = readJ5<any>(indexPath, {});
        const topicsDir = join(dirPath, "topics");
        const tFiles = visible(topicsDir).filter((e) => extname(e) === ".json5");
        const tMap = new Map<string, Topic>();
        for (const tf of tFiles) {
            const stem = basename(tf, ".json5");
            const fp = join(topicsDir, tf);
            const raw = readJ5<any>(fp, {});
            const t: Topic = {
                topic_id: String(raw.topic_id ?? raw.id ?? stem),
                title: String(raw.title ?? humanise(stem)),
                lessons: Array.isArray(raw.lessons) ? raw.lessons.map((x: any) => (typeof x === "string" ? x : String(x?.id ?? ""))) : [],
                filePath: fp,
            };
            tMap.set(stem, t);
            tMap.set(t.topic_id, t);
        }
        const topics: Topic[] = [];
        if (Array.isArray(cIdx.topics)) {
            for (const item of cIdx.topics) {
                const key = typeof item === "string" ? item : String(item?.topic_id ?? item?.id ?? "");
                const found = tMap.get(key);
                if (found && !topics.includes(found)) topics.push(found);
            }
        }
        for (const t of new Set(tMap.values())) {
            if (!topics.includes(t)) topics.push(t);
        }
        return {
            id: String(cIdx.id ?? cDir),
            title: String(cIdx.title ?? humanise(cDir)),
            level: String(cIdx.level ?? ""),
            exam_board: String(cIdx.exam_board ?? ""),
            grade_scale: String(cIdx.grade_scale ?? ""),
            topics,
            dirPath,
            indexPath,
        };
    });
}

function saveRootIndex(cs: Course[]) {
    writeJ5(join(CONTENT_DIR, "index.json5"), { courses: cs.map((c) => basename(c.dirPath)) });
}

function saveCourseIndex(c: Course) {
    writeJ5(c.indexPath, {
        id: c.id,
        title: c.title,
        ...(c.level ? { level: c.level } : {}),
        ...(c.exam_board ? { exam_board: c.exam_board } : {}),
        ...(c.grade_scale ? { grade_scale: c.grade_scale } : {}),
        topics: c.topics.map((t) => basename(t.filePath, ".json5")),
    });
}

function saveTopicFile(t: Topic) {
    writeJ5(t.filePath, {
        topic_id: t.topic_id,
        title: t.title,
        lessons: t.lessons,
    });
}

function saveLessonFile(l: Lesson) {
    writeJ5(join(LESSONS_DIR, `${l.id}.json5`), {
        id: l.id,
        title: l.title,
        read_content: l.read_content,
        ...(l.prerequisites.length ? { prerequisites: l.prerequisites } : {}),
        questions: l.questions,
    });
}

function saveQuestionFile(q: Question) {
    writeJ5(join(QUESTIONS_DIR, `${q.id}.json5`), cleanQ(q));
}

function splitAll(): { courses: number; topics: number; lessons: number; questions: number; errors: string[] } {
    const stats = { courses: 0, topics: 0, lessons: 0, questions: 0, errors: [] as string[] };
    mkdirSync(COURSES_DIR, { recursive: true });
    mkdirSync(LESSONS_DIR, { recursive: true });
    mkdirSync(QUESTIONS_DIR, { recursive: true });

    const registerQ = (q: any, fallback: string): string => {
        if (typeof q === "string") return q;
        const nq = normaliseQ({ ...q, id: slug(q?.id ?? fallback) }, fallback);
        if (Array.isArray(nq.parts)) {
            nq.parts = nq.parts.map((p, i) => {
                if (typeof p === "string") return p;
                if (p && typeof p === "object" && p.question !== undefined && typeof p.question === "object") {
                    const pid = registerQ(p.question, `${nq.id}-part-${i + 1}`);
                    return {
                        question: pid,
                        ...(p.variable_mapping ? { variable_mapping: p.variable_mapping } : {}),
                        ...(typeof p.index === "number" ? { index: p.index } : {}),
                    };
                }
                return p;
            });
        }
        saveQuestionFile(nq);
        stats.questions++;
        return nq.id;
    };

    const registerL = (l: any, fallback: string): string => {
        if (typeof l === "string") return l;
        const id = slug(l?.id ?? l?.title ?? fallback);
        const qIds = Array.isArray(l?.questions) ? l.questions.map((q: any, i: number) => registerQ(q, `${id}-q${i + 1}`)) : [];
        saveLessonFile({
            id,
            title: String(l?.title ?? humanise(id)),
            read_content: String(l?.read_content ?? ""),
            prerequisites: Array.isArray(l?.prerequisites) ? l.prerequisites.map(String) : [],
            questions: qIds,
        });
        stats.lessons++;
        return id;
    };

    const emitLegacyQuestions = (dir: string) => {
        if (!existsSync(dir)) return;
        for (const e of visible(dir)) {
            const fp = join(dir, e);
            if (statSync(fp).isDirectory()) emitLegacyQuestions(fp);
            else if (extname(e) === ".json5") {
                try {
                    const d = readJ5Strict(fp);
                    if (Array.isArray(d)) d.forEach((q, i) => registerQ(q, `${basename(e, ".json5")}-${i + 1}`));
                    else if (Array.isArray(d?.questions)) d.questions.forEach((q: any, i: number) => registerQ(q, `${basename(e, ".json5")}-${i + 1}`));
                    else if (d && typeof d === "object") registerQ(d, basename(e, ".json5"));
                } catch (err: any) {
                    stats.errors.push(`${relative(CONTENT_DIR, fp)}: ${err.message}`);
                }
            }
        }
    };

    for (const f of visible(LESSONS_DIR)) {
        if (extname(f) !== ".json5") continue;
        const fp = join(LESSONS_DIR, f);
        try {
            const raw = readJ5Strict(fp);
            if (Array.isArray(raw?.questions) && raw.questions.some((q: any) => q && typeof q === "object")) {
                registerL(raw, basename(f, ".json5"));
            }
        } catch (err: any) {
            stats.errors.push(`${relative(CONTENT_DIR, fp)}: ${err.message}`);
        }
    }

    for (const cDir of visible(COURSES_DIR)) {
        const cp = join(COURSES_DIR, cDir);
        if (!statSync(cp).isDirectory()) continue;
        const cIdxPath = join(cp, "index.json5");
        let cIdx: any = {};
        try {
            if (existsSync(cIdxPath)) cIdx = readJ5Strict(cIdxPath);
        } catch (err: any) {
            stats.errors.push(`${relative(CONTENT_DIR, cIdxPath)}: ${err.message}`);
            continue;
        }
        let changed = false;
        const outTopics: string[] = [];
        if (Array.isArray(cIdx.topics)) {
            cIdx.topics.forEach((t: any, i: number) => {
                if (typeof t === "string") {
                    outTopics.push(t);
                } else if (t && typeof t === "object") {
                    const tid = slug(t.topic_id ?? t.id ?? t.title ?? `topic-${i + 1}`);
                    const lids = Array.isArray(t.lessons) ? t.lessons.map((l: any, li: number) => registerL(l, `${tid}-l${li + 1}`)) : [];
                    if (Array.isArray(t.questions)) t.questions.forEach((q: any, qi: number) => registerQ(q, `${tid}-q${qi + 1}`));
                    saveTopicFile({ topic_id: tid, title: String(t.title ?? humanise(tid)), lessons: lids, filePath: join(cp, "topics", `${tid}.json5`) });
                    outTopics.push(tid);
                    stats.topics++;
                    changed = true;
                }
            });
        }
        if (changed) writeJ5(cIdxPath, { ...cIdx, topics: outTopics });

        const td = join(cp, "topics");
        for (const tf of visible(td)) {
            if (extname(tf) !== ".json5") continue;
            const tfp = join(td, tf);
            try {
                const raw = readJ5Strict(tfp);
                if (Array.isArray(raw?.lessons) && raw.lessons.some((l: any) => l && typeof l === "object")) {
                    const tid = slug(raw.topic_id ?? raw.id ?? basename(tf, ".json5"));
                    const lids = raw.lessons.map((l: any, li: number) => registerL(l, `${tid}-l${li + 1}`));
                    writeJ5(tfp, { topic_id: tid, title: String(raw.title ?? humanise(tid)), lessons: lids });
                    stats.topics++;
                }
            } catch (err: any) {
                stats.errors.push(`${relative(CONTENT_DIR, tfp)}: ${err.message}`);
            }
        }
    }

    for (const entry of visible(CONTENT_DIR)) {
        if (entry === "courses" || entry === "lessons" || entry === "questions") continue;
        const fp = join(CONTENT_DIR, entry);
        if (!statSync(fp).isDirectory()) continue;
        const cId = slug(entry);
        const targetCourseDir = join(COURSES_DIR, cId);
        const cIdxPath = join(fp, "index.json5");
        let cIdx: any = {};
        try {
            if (existsSync(cIdxPath)) cIdx = readJ5Strict(cIdxPath);
        } catch (err: any) {
            stats.errors.push(`${relative(CONTENT_DIR, cIdxPath)}: ${err.message}`);
            continue;
        }
        emitLegacyQuestions(join(fp, "questions"));
        if (Array.isArray(cIdx.questions)) cIdx.questions.forEach((q: any, i: number) => registerQ(q, `${cId}-q${i + 1}`));
        const topicSlugs: string[] = [];
        const addLegacyTopic = (tIdx: any, fallback: string, tSubDir?: string) => {
            const tid = slug(tIdx?.topic_id ?? tIdx?.id ?? tIdx?.title ?? fallback);
            if (tSubDir) emitLegacyQuestions(join(tSubDir, "questions"));
            if (Array.isArray(tIdx?.questions)) tIdx.questions.forEach((q: any, i: number) => registerQ(q, `${tid}-q${i + 1}`));
            const discovered = new Map<string, string>();
            if (tSubDir && existsSync(tSubDir)) {
                for (const lf of visible(tSubDir)) {
                    if (lf === "index.json5" || lf === "questions" || extname(lf) !== ".json5") continue;
                    const lfp = join(tSubDir, lf);
                    try {
                        const rawL = readJ5Strict(lfp);
                        const stem = basename(lf, ".json5");
                        const lid = registerL({ id: rawL?.id ?? stem, ...rawL }, stem);
                        discovered.set(stem, lid);
                        discovered.set(lid, lid);
                    } catch (err: any) {
                        stats.errors.push(`${relative(CONTENT_DIR, lfp)}: ${err.message}`);
                    }
                }
            }
            const ordered: string[] = [];
            const seen = new Set<string>();
            if (Array.isArray(tIdx?.lessons)) {
                tIdx.lessons.forEach((l: any, i: number) => {
                    const lid = typeof l === "string" ? (discovered.get(l) ?? l) : registerL(l, `${tid}-l${i + 1}`);
                    if (!seen.has(lid)) {
                        seen.add(lid);
                        ordered.push(lid);
                    }
                });
            }
            for (const lid of new Set(discovered.values())) {
                if (!seen.has(lid)) {
                    seen.add(lid);
                    ordered.push(lid);
                }
            }
            saveTopicFile({
                topic_id: tid,
                title: String(tIdx?.title ?? humanise(tid)),
                lessons: ordered,
                filePath: join(targetCourseDir, "topics", `${tid}.json5`),
            });
            if (!topicSlugs.includes(tid)) topicSlugs.push(tid);
            stats.topics++;
        };

        if (Array.isArray(cIdx.topics)) {
            cIdx.topics.forEach((t: any, i: number) => {
                if (typeof t === "string") {
                    const sub = join(fp, t);
                    const tIdx = existsSync(join(sub, "index.json5")) ? readJ5(join(sub, "index.json5"), {}) : {};
                    addLegacyTopic(tIdx, t, sub);
                } else if (t && typeof t === "object") {
                    addLegacyTopic(t, `topic-${i + 1}`);
                }
            });
        }
        for (const subEntry of visible(fp)) {
            if (subEntry === "index.json5" || subEntry === "questions") continue;
            const subPath = join(fp, subEntry);
            if (!statSync(subPath).isDirectory()) continue;
            const tid = slug(subEntry);
            if (topicSlugs.includes(tid)) continue;
            const tIdx = existsSync(join(subPath, "index.json5")) ? readJ5(join(subPath, "index.json5"), {}) : {};
            addLegacyTopic(tIdx, subEntry, subPath);
        }
        writeJ5(join(targetCourseDir, "index.json5"), {
            id: cId,
            title: String(cIdx.title ?? humanise(cId)),
            ...(cIdx.level ? { level: cIdx.level } : {}),
            ...(cIdx.exam_board ? { exam_board: cIdx.exam_board } : {}),
            ...(cIdx.grade_scale ? { grade_scale: cIdx.grade_scale } : {}),
            topics: topicSlugs,
        });
        stats.courses++;
    }

    const rootCourseDirs = visible(COURSES_DIR).filter((e) => statSync(join(COURSES_DIR, e)).isDirectory());
    writeJ5(join(CONTENT_DIR, "index.json5"), { courses: rootCourseDirs });
    return stats;
}

function formatAll(): { formatted: number; unchanged: number; errors: string[] } {
    let formatted = 0;
    let unchanged = 0;
    const errors: string[] = [];
    const walk = (dir: string) => {
        for (const e of visible(dir)) {
            const fp = join(dir, e);
            if (statSync(fp).isDirectory()) walk(fp);
            else if (extname(e) === ".json5") {
                try {
                    const before = readFileSync(fp, "utf-8");
                    const parsed = JSON5.parse(before);
                    const after = fmtJ5(parsed) + "\n";
                    if (before !== after) {
                        writeFileSync(fp, after, "utf-8");
                        formatted++;
                    } else {
                        unchanged++;
                    }
                } catch (err: any) {
                    errors.push(`${relative(CONTENT_DIR, fp)}: ${err.message}`);
                }
            }
        }
    };
    walk(CONTENT_DIR);
    return { formatted, unchanged, errors };
}

function findUnused(): OrphanItem[] {
    const linkedLessons = new Set<string>();
    const prereqOf = new Map<string, string[]>();
    const linkedQuestions = new Set<string>();

    for (const c of courses) {
        for (const t of c.topics) {
            for (const lid of t.lessons) linkedLessons.add(lid);
        }
    }
    for (const l of lessons.values()) {
        for (const p of l.prerequisites) {
            if (!prereqOf.has(p)) prereqOf.set(p, []);
            prereqOf.get(p)!.push(l.id);
        }
        for (const qid of l.questions) linkedQuestions.add(qid);
    }
    const markPartRefs = (q: Question) => {
        if (!q.parts) return;
        for (const p of q.parts) {
            if (typeof p === "string") linkedQuestions.add(p);
            else if (p && typeof p === "object" && typeof p.question === "string") linkedQuestions.add(p.question);
        }
    };
    for (const q of questions.values()) markPartRefs(q);

    const out: OrphanItem[] = [];
    for (const l of lessons.values()) {
        if (!linkedLessons.has(l.id)) {
            const refs = prereqOf.get(l.id);
            out.push({
                kind: "lesson",
                id: l.id,
                title: l.title,
                note: refs?.length ? `prereq of: ${refs.join(", ")}` : `${l.questions.length} q`,
                selected: false,
            });
        }
    }
    for (const q of questions.values()) {
        if (!linkedQuestions.has(q.id)) {
            out.push({
                kind: "question",
                id: q.id,
                title: trunc(q.prompt.replace(/\s+/g, " "), 55) || "(empty prompt)",
                note: q.type,
                selected: false,
            });
        }
    }
    return out.sort((a, b) => a.kind.localeCompare(b.kind) || natSort(a.id, b.id));
}

function lintQuestion(
    q: Question,
    scope: string,
    parent?: Question,
    mapping?: Record<string, string>,
    jump?: () => void,
): ValidationIssue[] {
    const out: ValidationIssue[] = [];
    const declared = new Set<string>();
    const addVars = (target?: Question) => {
        target?.constrained.forEach((v) => declared.add(v.name));
        target?.derived.forEach((v) => declared.add(v.name));
    };
    addVars(parent);
    addVars(q);
    if (mapping) Object.keys(mapping).forEach((k) => declared.add(k));

    if (!QUESTION_TYPES.includes(q.type)) out.push({ severity: "error", scope, message: `Invalid type "${q.type}"`, jump });
    if (!Number.isFinite(q.marks) || q.marks <= 0) out.push({ severity: "error", scope, message: `Invalid marks: ${q.marks}`, jump });
    if (q.marking_type && !MARKING_TYPES.includes(q.marking_type)) out.push({ severity: "warn", scope, message: `Unknown marking_type "${q.marking_type}"`, jump });
    if (!q.prompt.trim()) out.push({ severity: "error", scope, message: "Empty prompt", jump });

    const texts: string[] = [q.prompt, q.hint, q.explanation];
    if (q.type === "basic" || q.type === "maths") {
        const ans = (q.answers as string[] | undefined) ?? [];
        if (!ans.length) out.push({ severity: "error", scope, message: "No answers defined", jump });
        texts.push(...ans);
    } else if (q.type === "cloze") {
        const ans = (q.answers as string[][] | undefined) ?? [];
        const blanks = (q.prompt.match(/\{\{[^}]*\}\}/g) ?? []).length;
        if (blanks !== ans.length) out.push({ severity: "error", scope, message: `Cloze has ${blanks} blank(s) in prompt vs ${ans.length} answer slot(s)`, jump });
        ans.forEach((b) => texts.push(...b));
    }

    if (q.type !== "multimaths" && q.type !== "multistep") {
        if (!q.hint.trim()) out.push({ severity: "info", scope, message: "Missing hint", jump });
        if (!q.explanation.trim()) out.push({ severity: "info", scope, message: "Missing explanation", jump });
        if (q.parts?.length) out.push({ severity: "error", scope, message: `Type "${q.type}" must not define parts`, jump });
    } else if (!q.parts?.length) {
        out.push({ severity: "warn", scope, message: `${q.type} has 0 parts`, jump });
    }

    const used = new Set<string>();
    for (const txt of texts) {
        for (const name of extractPlaceholders(txt)) {
            used.add(name);
            if (!declared.has(name)) {
                out.push({ severity: "error", scope, message: `Undeclared placeholder [[${name}]]`, jump });
            }
        }
    }
    for (const d of q.derived) {
        if (d.expression.includes("**")) {
            out.push({ severity: "warn", scope, message: `Derived "${d.name}" uses ** instead of ^`, jump });
        }
        for (const name of extractPlaceholders(d.expression)) {
            used.add(name);
            if (!declared.has(name)) {
                out.push({ severity: "error", scope, message: `Derived "${d.name}" references undeclared [[${name}]]`, jump });
            }
        }
    }
    for (const v of q.constrained) {
        if (v.min > v.max) out.push({ severity: "error", scope, message: `Var "${v.name}": min (${v.min}) > max (${v.max})`, jump });
        if (!v.step || v.step <= 0) out.push({ severity: "error", scope, message: `Var "${v.name}": step must be > 0`, jump });
        else {
            const excl = new Set(v.exclude);
            let count = 0;
            for (let x = v.min; x <= v.max + v.step * 1e-9; x += v.step) {
                if (!excl.has(Number(x.toFixed(6)))) {
                    count++;
                    break;
                }
            }
            if (!count) out.push({ severity: "error", scope, message: `Var "${v.name}": empty domain after exclude`, jump });
        }
        if (!used.has(v.name) && !(q.parts?.length)) {
            out.push({ severity: "warn", scope, message: `Unused variable "${v.name}"`, jump });
        }
    }
    if (q.constraints.length) {
        const sample = sampleVariables(q, parent, mapping);
        if (!sample.constraintOk) {
            out.push({ severity: "error", scope, message: `Constraints failed across 100 sample draws`, jump });
        }
    }
    if (mapping && parent) {
        const pVars = new Set([...parent.constrained.map((v) => v.name), ...parent.derived.map((v) => v.name)]);
        for (const [t, s] of Object.entries(mapping)) {
            if (!pVars.has(s)) out.push({ severity: "warn", scope, message: `variable_mapping "${t}" -> unknown parent var "${s}"`, jump });
        }
    }
    return out;
}

function validateCurriculum(): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    for (const le of loadErrors) {
        issues.push({ severity: "error", scope: "load", message: le });
    }
    const visitMap = new Map<string, number>();
    const dfsCycle = (id: string, stack: string[]) => {
        const state = visitMap.get(id) ?? 0;
        if (state === 1) {
            issues.push({ severity: "error", scope: `lesson:${id}`, message: `Prerequisite cycle: ${[...stack.slice(stack.indexOf(id)), id].join(" -> ")}` });
            return;
        }
        if (state === 2) return;
        visitMap.set(id, 1);
        const l = lessons.get(id);
        if (l) {
            for (const p of l.prerequisites) dfsCycle(p, [...stack, id]);
        }
        visitMap.set(id, 2);
    };

    for (const [ci, c] of courses.entries()) {
        for (const [ti, t] of c.topics.entries()) {
            for (const [li, lid] of t.lessons.entries()) {
                if (!lessons.has(lid)) {
                    issues.push({
                        severity: "error",
                        scope: `${c.id}/${t.topic_id}`,
                        message: `Missing lesson file "${lid}"`,
                        jump: () => {
                            level = "lessons";
                            cIdx = ci;
                            tIdx = ti;
                            lIdx = li;
                            viewMode = "browse";
                            renderAll();
                        },
                    });
                }
            }
        }
    }
    for (const l of lessons.values()) {
        for (const p of l.prerequisites) {
            if (!lessons.has(p)) {
                issues.push({ severity: "error", scope: `lesson:${l.id}`, message: `Unknown prerequisite "${p}"` });
            }
        }
        dfsCycle(l.id, []);
        for (const qid of l.questions) {
            if (!questions.has(qid)) {
                issues.push({ severity: "error", scope: `lesson:${l.id}`, message: `Missing question file "${qid}"` });
            }
        }
    }

    const qJump = (qid: string) => () => {
        for (let ci = 0; ci < courses.length; ci++) {
            for (let ti = 0; ti < courses[ci].topics.length; ti++) {
                const t = courses[ci].topics[ti];
                for (let li = 0; li < t.lessons.length; li++) {
                    const l = lessons.get(t.lessons[li]);
                    const qi = l?.questions.indexOf(qid) ?? -1;
                    if (qi >= 0) {
                        cIdx = ci;
                        tIdx = ti;
                        lIdx = li;
                        qIdx = qi;
                        level = "questions";
                        viewMode = "browse";
                        renderAll();
                        openQuestionEditor(questions.get(qid)!);
                        return;
                    }
                }
            }
        }
        const q = questions.get(qid);
        if (q) openQuestionEditor(q);
    };

    for (const q of questions.values()) {
        issues.push(...lintQuestion(q, `q:${q.id}`, undefined, undefined, qJump(q.id)));
        if (q.parts?.length) {
            const seenPart = new Set<string>();
            const entries = getPartEntries(q, questions);
            entries.forEach((pe, pi) => {
                if (seenPart.has(pe.question.id)) {
                    issues.push({ severity: "error", scope: `q:${q.id}[${pi}]`, message: `Duplicate part id "${pe.question.id}"`, jump: qJump(q.id) });
                }
                seenPart.add(pe.question.id);
                if (pe.inline && questions.has(pe.question.id)) {
                    issues.push({ severity: "warn", scope: `q:${q.id}[${pi}]`, message: `Inline part id "${pe.question.id}" collides with standalone question`, jump: qJump(q.id) });
                }
                issues.push(...lintQuestion(pe.question, `q:${q.id}/${pe.question.id}`, q, pe.variable_mapping, qJump(q.id)));
            });
        }
    }

    const orphans = findUnused();
    if (orphans.length) {
        issues.push({
            severity: "info",
            scope: "cleanup",
            message: `${orphans.length} unlinked item(s) found — press X to clean up`,
            jump: () => openOrphansView(),
        });
    }
    return issues;
}

function buildAutofillQuestionPrompt(isPart: boolean, parent?: Question): string {
    const parentVars = parent
        ? JSON.stringify({ constrained: parent.constrained, derived: parent.derived, constraints: parent.constraints })
        : "none";

    return [
        "You are an expert UK A-Level and GCSE Mathematics & Further Mathematics examiner converting a draft Nanostudy question prompt into a complete, reverse-engineered, calculator-free templated question.",
        "Return ONLY a single raw JSON object `{...}` (NEVER a top-level array `[...]`, no markdown fences, no commentary):",
        `{ "prompt": "...", "constrained": [{ "name": "k", "type": "number", "min": 1, "max": 6, "step": 1, "exclude": [] }], "derived": [{ "name": "d", "type": "maths", "expression": "3*[[k]]" }], "constraints": [], "answers": ["[[k]]"], "hint": "...", "explanation": "...", "parts": [] }`,
        "",
        "RULES:",
        "- If `prompt` is null/empty, infer the question wording and mathematical scope directly from `id` (and `course`/`lesson` if provided).",
        "- Keep the intent of the user's draft prompt, replacing hardcoded numbers with `[[var]]` placeholders where appropriate so it becomes a reusable template.",
        "- Work backwards from the answer: choose clean integers/simple ratios/Pythagorean triples/exact trig angles in `constrained` (exclude 0 where it trivialises or breaks division) and compute coefficients/RHS in `derived`.",
        "- Add `constraints` expressions whenever random draws could produce degenerate or trivial cases.",
        "- NEVER use `**` in `derived` expressions; use `*` and `^`.",
        "- Every `[[var]]` used in `prompt`, `hint`, `explanation`, `answers`, or `parts` MUST exist in `constrained`, `derived`, or the parent question variables.",
        "- For `type: \"cloze\"`, return `answers` as `string[][]` matching the exact number of `{{blank}}` occurrences.",
        "- For `type: \"multimaths\"` or `\"multistep\"`, populate `parts` with at least 2 scaffolded objects, each having `id`, `type`, `marking_type`, `prompt`, `hint`, `explanation`, and `answers`.",
        "- `hint`: provoke recall of the method/theorem/pitfall without giving away the answer or intermediate numerical result.",
        "- `explanation`: full step-by-step worked solution using `[[var]]` and valid double-escaped JSON LaTeX (`$...$`).",
        "- British English throughout.",
        isPart ? `Editing a nested part. Existing parent variables available to reuse: ${parentVars}` : "",
    ]
        .filter(Boolean)
        .join("\n");
}

async function executeAutofillQuestion(fields: EditorField[], q: Question, parent?: Question, isPart = false) {
    if (aiBusy) return;
    const promptField = fields.find((f) => f.key === "prompt");
    const draftPrompt = promptField?.value.trim() ?? "";
    const typeField = fields.find((f) => f.key === "type");
    const qType = (typeField?.value ?? q.type) as QuestionType;
    const idField = fields.find((f) => f.key === "id");
    const qId = idField?.value.trim() || q.id;

    startAiTimer(draftPrompt ? `Autofilling ${qId}` : `Generating ${qId} from ID`);
    try {
        const userPayload = JSON.stringify({
            id: qId,
            type: qType,
            course: curCourse() ? `${curCourse()!.title} (${curCourse()!.level}, ${curCourse()!.exam_board})` : undefined,
            lesson: curLesson()?.title,
            prompt: draftPrompt || null,
            instruction: draftPrompt
                ? "Expand the draft prompt into a complete templated question."
                : "No prompt was given. Infer the exact mathematical skill and question wording from `id`, `type`, `course`, and `lesson`, then generate a complete templated question.",
        });
        const { text, usage, finishReason } = await callAiOnce(buildAutofillQuestionPrompt(isPart, parent), userPayload);
        mkdirSync(REPO_ROOT, { recursive: true });
        writeFileSync(AI_RAW_PATH, text, "utf-8");
        pushLog(`Autofill completed: ${usage}, finish=${finishReason}, chars=${text.length}`);
        if (finishReason === "MAX_TOKENS" || finishReason === "length") {
            throw new Error("Output truncated. Raise aiMaxTokens.");
        }
        const rawParsed = extractJson(text);
        const parsed = Array.isArray(rawParsed) && rawParsed.length === 1 && typeof rawParsed[0] === "object" ? rawParsed[0] : rawParsed;

        const setField = (key: string, val: string) => {
            const f = fields.find((x) => x.key === key);
            if (!f) return;
            f.value = val;
            f.cursor = val.length;
            f.scrollX = 0;
            f.scrollY = 0;
        };

        if (typeof parsed.prompt === "string" && parsed.prompt.trim()) setField("prompt", normaliseLatex(parsed.prompt));
        if (Array.isArray(parsed.constrained)) {
            const cText = parsed.constrained
                .map((v: any) => `${v.name}:${v.min}:${v.max}:${v.step ?? 1}:${Array.isArray(v.exclude) ? v.exclude.join(",") : ""}`)
                .join("\n");
            setField("constrained", cText);
        }
        if (Array.isArray(parsed.derived)) {
            const dText = parsed.derived.map((v: any) => `${v.name}=${v.expression}`).join("\n");
            setField("derived", dText);
        }
        if (Array.isArray(parsed.constraints)) {
            setField("constraints", parsed.constraints.map(String).join("\n"));
        }
        if (Array.isArray(parsed.answers)) {
            const aText =
                qType === "cloze"
                    ? parsed.answers.map((b: any) => (Array.isArray(b) ? b.map(normaliseLatex).join(" | ") : normaliseLatex(String(b)))).join("\n")
                    : parsed.answers.map((a: any) => normaliseLatex(String(a))).join(" | ");
            setField("answers", aText);
        }
        if (typeof parsed.hint === "string") setField("hint", normaliseLatex(parsed.hint));
        if (typeof parsed.explanation === "string") setField("explanation", normaliseLatex(parsed.explanation));

        let rebuiltParts = false;
        if ((qType === "multimaths" || qType === "multistep") && Array.isArray(parsed.parts) && parsed.parts.length) {
            q.parts = parsed.parts.map((p: any, i: number) =>
                cleanQ(normaliseQ({ ...p, id: slug(p?.id ?? `${qId}-part-${i + 1}`) }, `${qId}-part-${i + 1}`)),
            );
            rebuiltParts = true;
        }

        editorDirty = true;
        if (rebuiltParts && typeof (openQuestionEditor as any)._rebuild === "function") {
            (openQuestionEditor as any)._rebuild("ai_autofill");
        } else {
            renderAll();
        }
        setStatus(`Autofilled ${qId} (${usage}) — review and Ctrl+S to save`);
    } catch (e: any) {
        pushLog(`Autofill ERROR: ${e.message}`);
        setStatus(`Autofill failed: ${trunc(e.message, 80)} (press L)`);
    } finally {
        stopAiTimer();
    }
}

function buildTopicOrLessonPrompt(course: Course, mode: "topic" | "lesson", targetLesson?: Lesson): string {
    const multiMathsExample = `{ "id": "line-plane-intersection-parameter", "type": "multimaths", "prompt": "Find the intersection of the line $r = \\begin{pmatrix} [[x0]] \\\\ [[y0]] \\\\ [[z0]] \\end{pmatrix} + \\lambda \\begin{pmatrix} [[dx]] \\\\ [[dy]] \\\\ [[dz]] \\end{pmatrix}$ and the plane $[[a]]x + [[b]]y + [[c]]z = [[d]]$.", "constrained": [{ "name": "x0", "type": "number", "min": -3, "max": 3, "step": 1, "exclude": [] }, { "name": "y0", "type": "number", "min": -3, "max": 3, "step": 1, "exclude": [] }, { "name": "z0", "type": "number", "min": -3, "max": 3, "step": 1, "exclude": [] }, { "name": "dx", "type": "number", "min": -2, "max": 2, "step": 1, "exclude": [0] }, { "name": "dy", "type": "number", "min": -2, "max": 2, "step": 1, "exclude": [0] }, { "name": "dz", "type": "number", "min": -2, "max": 2, "step": 1, "exclude": [0] }, { "name": "lam", "type": "number", "min": -3, "max": 3, "step": 1, "exclude": [0] }, { "name": "a", "type": "number", "min": -2, "max": 2, "step": 1, "exclude": [0] }, { "name": "b", "type": "number", "min": -2, "max": 2, "step": 1, "exclude": [0] }, { "name": "c", "type": "number", "min": -2, "max": 2, "step": 1, "exclude": [0] }], "derived": [{ "name": "ix", "type": "maths", "expression": "[[x0]]+[[lam]]*[[dx]]" }, { "name": "iy", "type": "maths", "expression": "[[y0]]+[[lam]]*[[dy]]" }, { "name": "iz", "type": "maths", "expression": "[[z0]]+[[lam]]*[[dz]]" }, { "name": "d", "type": "maths", "expression": "[[a]]*[[ix]]+[[b]]*[[iy]]+[[c]]*[[iz]]" }], "constraints": ["a*dx + b*dy + c*dz != 0"], "parts": [{ "id": "line-plane-intersection-find-lambda", "type": "maths", "marking_type": "cas", "prompt": "Substitute the parametric form of the line into the plane equation and solve for $\\lambda$.", "hint": "Write $x$, $y$, and $z$ in terms of $\\lambda$ first — what happens when you collect the $\\lambda$ terms on one side?", "explanation": "Writing $x = [[x0]] + [[dx]]\\lambda$, $y = [[y0]] + [[dy]]\\lambda$, and $z = [[z0]] + [[dz]]\\lambda$ and substituting into $[[a]]x + [[b]]y + [[c]]z = [[d]]$ gives a linear equation in $\\lambda$. Collecting like terms and dividing through yields $\\lambda = [[lam]]$.", "answers": ["[[lam]]"] }, { "id": "line-plane-intersection-final-point", "type": "maths", "marking_type": "cas", "prompt": "Hence state the coordinates of the point of intersection.", "hint": "Now that you have $\\lambda$, which equation turns it directly back into $(x, y, z)$?", "explanation": "Substituting $\\lambda = [[lam]]$ into the line equation gives $x = [[x0]] + ([[lam]])([[dx]]) = [[ix]]$, $y = [[y0]] + ([[lam]])([[dy]]) = [[iy]]$, and $z = [[z0]] + ([[lam]])([[dz]]) = [[iz]]$. Therefore the point of intersection is $([[ix]], [[iy]], [[iz]])$.", "answers": ["([[ix]],[[iy]],[[iz]])"] }] }`;

    const mathsTemplatedExample = `{ "id": "quadratic-complex-roots-monic", "type": "maths", "marking_type": "cas", "prompt": "Solve $z^2 + [[b]]z + [[c]] = 0$, giving your answers in the form $p \\pm qi$.", "constrained": [{ "name": "p", "type": "number", "min": -5, "max": 5, "step": 1, "exclude": [0] }, { "name": "q", "type": "number", "min": 1, "max": 5, "step": 1, "exclude": [] }], "derived": [{ "name": "b", "type": "maths", "expression": "-2*[[p]]" }, { "name": "c", "type": "maths", "expression": "[[p]]*[[p]]+[[q]]*[[q]]" }, { "name": "disc", "type": "maths", "expression": "-4*[[q]]*[[q]]" }], "constraints": [], "hint": "Think about completing the square or the discriminant — what does a negative value under the square root introduce?", "explanation": "The discriminant is $\\Delta = ([[b]])^2 - 4(1)([[c]]) = [[disc]]$. Completing the square gives $(z - ([[p]]))^2 + [[q]]^2 = 0$, so $(z - ([[p]]))^2 = -[[q]]^2$ and hence $z = [[p]] \\pm [[q]]i$.", "answers": ["[[p]]\\pm[[q]]i"] }`;

    const mathsReverseExample = `{ "id": "point-to-plane-distance-pythag", "type": "maths", "marking_type": "cas", "prompt": "Find the shortest distance from the origin to the plane $x + 2y + 2z = [[d]]$.", "constrained": [{ "name": "k", "type": "number", "min": 1, "max": 6, "step": 1, "exclude": [] }], "derived": [{ "name": "d", "type": "maths", "expression": "3*[[k]]" }], "constraints": [], "hint": "Which vector is perpendicular to the plane, and how do you scale the constant term to get the perpendicular distance?", "explanation": "The normal vector is $n = \\begin{pmatrix} 1 \\\\ 2 \\\\ 2 \\end{pmatrix}$ with magnitude $|n| = \\sqrt{1^2 + 2^2 + 2^2} = \\sqrt{9} = 3$. The shortest distance from the origin to $r \\cdot n = [[d]]$ is $\\frac{|[[d]]|}{|n|} = \\frac{[[d]]}{3} = [[k]]$.", "answers": ["[[k]]"] }`;

    const clozeExample = `{ "id": "complex-conjugate-theorem-condition", "type": "cloze", "prompt": "Non-real roots of a polynomial equation occur in complex conjugate pairs only when all of the polynomial's {{coefficients}} are {{real}}.", "constrained": [], "derived": [], "constraints": [], "hint": "Consider what property of the numbers multiplying each power of $z$ guarantees symmetry across the horizontal axis on an Argand diagram.", "explanation": "Taking the conjugate of the entire equation $a_n z^n + \\dots + a_0 = 0$ leaves the equation unchanged only when $a_k^* = a_k$, meaning every coefficient must be real.", "answers": [["coefficients"], ["real"]] }`;

    const schemaBlock =
        mode === "lesson"
            ? `{ "source_checklist": ["exact heading/bullet/example from pasted text"], "question_plan": ["10-20 specific question slugs matching every item in source_checklist"], "questions": [ ... ] }`
            : `{ "topic_id": "kebab-id", "title": "Topic Title", "source_checklist": ["every heading/subheading/bullet/method/example from pasted text"], "lessons": [{ "id": "kebab-lesson-id", "title": "Lesson Title", "question_plan": ["10-20 specific question slugs covering every concept in this lesson"], "read_content": "", "prerequisites": [], "questions": [ ... ] }] }`;

    return [
        "You are an expert UK A-Level and GCSE Mathematics & Further Mathematics examiner writing exhaustive, templated Nanostudy question banks.",
        "Return ONLY a single raw JSON object `{...}` matching this exact shape (NEVER a top-level array `[...]`, no markdown fences, no commentary):",
        schemaBlock,
        "",
        "REFERENCE TEMPLATES (copy the structure and variable quality — NOT the count):",
        `1. Multi-step (multimaths): ${multiMathsExample}`,
        `2. Templated single-step (maths): ${mathsTemplatedExample}`,
        `3. Reverse-engineered single-step (maths): ${mathsReverseExample}`,
        `4. Conceptual recall (cloze): ${clozeExample}`,
        "",
        "EXHAUSTIVE SOURCE COVERAGE (CRITICAL):",
        "- The user may paste an exam specification, a full revision guide, worked examples, definitions, formulae, common pitfalls, or all of these combined.",
        "- FIRST, populate `source_checklist` with EVERY distinct heading, subheading, bullet point, definition, theorem, formula, method, proof variant, converse, worked example type, and edge case appearing anywhere in the pasted input. Do NOT summarise or skip sections.",
        "- SECOND, map EVERY single item in `source_checklist` into one or more lessons (in `topic` mode) and into `question_plan` as concrete kebab-case question slugs.",
        "- THIRD, generate one complete question object in `questions` for EVERY SINGLE slug listed in `question_plan` — never drop, merge, or truncate items.",
        "- For each concept in the revision guide, cover all relevant angles: definition/recall (`cloze`), straightforward fluency (`maths`), reverse/missing-parameter problems (`maths`), degenerate/boundary cases (`maths`), and full scaffolded exam procedures (`multimaths`).",
        "- In `topic` mode, typically produce 5–10 lessons (more if the pasted revision guide has more distinct subtopics).",
        "- In BOTH modes, aim for 10–20 questions per lesson (absolute minimum 8 if the lesson is genuinely tiny). NEVER stop at 4 questions.",
        "- If a `question` is `multimaths`/`multistep`, include at least 2 scaffolded objects in `parts`.",
        "- Do NOT hardcode fixed numbers for calculation questions. Every calculation question MUST define non-empty `constrained` variables (and `derived` variables whenever working backwards from an answer).",
        "",
        "READ CONTENT:",
        "- Keep `read_content` concise or empty (`\"\"`) unless explicitly asked for notes, so output tokens go into thorough questions rather than repeating the pasted revision guide.",
        "",
        "UNIQUE ID RULES:",
        "- Every question `id` MUST be globally unique kebab-case specific to the exact skill/case (never generic like `q1`, `part-1`, `solve`).",
        "- Every `parts[].id` MUST be specific to its parent question's context (prefixed with the parent question's distinctive stem plus the step role).",
        "",
        "NO-CALCULATOR & REVERSE-ENGINEERING RULE:",
        "- NO question may require a calculator. Every step must be cleanly doable by hand.",
        "- ALWAYS work backwards from the answer: choose clean integers, simple ratios, Pythagorean triples, or exact trig angles as `constrained` variables (exclude 0 where it trivialises or breaks division), and compute the question's coefficients, constants, matrix entries, and RHS inside `derived`.",
        "- Add `constraints` expressions whenever random draws could produce degenerate or trivial cases.",
        "- NEVER use `**` inside `derived` expressions; use `*` and `^`.",
        "- Every `[[var]]` used in `prompt`, `hint`, `explanation`, `answers`, or `parts` MUST exist in `constrained` or `derived`.",
        "",
        "HINTS & EXPLANATIONS:",
        "- `hint`: Provoke the student to recall the underlying method, theorem, identity, or common pitfall via a guiding prompt or question. NEVER give away the answer, intermediate numerical result, substituted final formula, or exact wording required.",
        "- `explanation`: Write a FULLY detailed step-by-step worked solution showing every substitution with `[[var]]`, explaining WHY each step holds, and ending clearly with the final answer. For the final part of a `multimaths` question, summarise the full chain start to finish.",
        "",
        "LANGUAGE & LATEX:",
        "- British English throughout (factorise, centre, anticlockwise, stationary point).",
        "- Wrap maths in `$...$` with valid double-escaped JSON LaTeX strings (`\\\\frac`, `\\\\sqrt`, `\\\\begin{pmatrix}`).",
        `Course: ${course.title} (${course.level}, ${course.exam_board}).`,
        mode === "lesson" && targetLesson ? `Target lesson: ${targetLesson.title} (${targetLesson.id}).` : "",
    ]
        .filter(Boolean)
        .join("\n");
}

function buildBulkHintExpPrompt(): string {
    return [
        "You are an expert UK A-Level and GCSE Mathematics & Further Mathematics tutor writing hints and worked explanations for Nanostudy.",
        "You will receive a JSON array of questions (and/or nested parts) missing a `hint`, an `explanation`, or both.",
        "Return ONLY a single raw JSON object `{...}` matching (NEVER a top-level array `[...]`, no markdown fences, no commentary):",
        '{ "updates": [{ "id": "exact-input-id", "hint": "...", "explanation": "..." }] }',
        "Only include fields listed in each item's `missing` array.",
        "",
        "RULES:",
        "- Preserve exact `[[var]]` placeholders from the input question, its `constrained`/`derived` variables, and `answers`.",
        "- `hint`: Provoke recall of the method, theorem, identity, or common trap — NEVER reveal the answer, intermediate numbers, plugged-in expression, or exact words required.",
        "- `explanation`: Write a FULLY detailed step-by-step worked solution showing every algebraic/arithmetic step using `[[var]]`, explaining WHY each step works, and ending with the exact final answer.",
        "- Use British English and valid double-escaped JSON LaTeX (`$...$`).",
        "- Return an update entry for EVERY input item in ONE single response.",
    ].join("\n");
}

function extractJson(raw: string): any {
    const cleaned = raw
        .replace(/^```(?:json5?|json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
    return JSON5.parse(cleaned);
}

async function callAiOnce(
    systemPrompt: string,
    userPrompt: string,
): Promise<{ text: string; usage: string; finishReason: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(10000, settings.aiTimeoutMs));
    try {
        if (settings.aiProvider === "gemini") {
            const key = process.env.GEMINI_API_KEY;
            if (!key) throw new Error("GEMINI_API_KEY missing from environment/.env");
            const generationConfig: Record<string, any> = {
                responseMimeType: "application/json",
                temperature: settings.aiTemperature,
                maxOutputTokens: settings.aiMaxTokens,
            };
            if (settings.aiThinkingBudget >= 0) {
                generationConfig.thinkingConfig = { thinkingBudget: settings.aiThinkingBudget };
            }
            const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${settings.aiModel}:generateContent?key=${key}`,
                {
                    method: "POST",
                    signal: controller.signal,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        system_instruction: { parts: [{ text: systemPrompt }] },
                        contents: [{ parts: [{ text: userPrompt }] }],
                        generationConfig,
                    }),
                },
            );
            const rawBody = await res.text();
            if (!res.ok) throw new Error(`Gemini ${res.status}: ${rawBody.slice(0, 240)}`);
            const j: any = JSON.parse(rawBody);
            const cand = j?.candidates?.[0];
            const text = cand?.content?.parts?.map((p: any) => p?.text ?? "").join("") ?? "";
            const um = j?.usageMetadata;
            const usage = um ? `in=${um.promptTokenCount ?? "?"} out=${um.candidatesTokenCount ?? "?"} think=${um.thoughtsTokenCount ?? 0}` : "usage n/a";
            return { text, usage, finishReason: String(cand?.finishReason ?? "") };
        }
        const key = process.env.OPENAI_API_KEY;
        if (!key) throw new Error("OPENAI_API_KEY missing from environment/.env");
        const baseUrl = settings.aiBaseUrl.replace(/\/$/, "");
        const res = await fetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
            body: JSON.stringify({
                model: settings.aiModel,
                temperature: settings.aiTemperature,
                max_tokens: settings.aiMaxTokens,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt },
                ],
            }),
        });
        const rawBody = await res.text();
        if (!res.ok) throw new Error(`OpenAI ${res.status}: ${rawBody.slice(0, 240)}`);
        const j: any = JSON.parse(rawBody);
        const choice = j?.choices?.[0];
        const text = choice?.message?.content ?? "";
        const um = j?.usage;
        const usage = um ? `in=${um.prompt_tokens ?? "?"} out=${um.completion_tokens ?? "?"}` : "usage n/a";
        return { text, usage, finishReason: String(choice?.finish_reason ?? "") };
    } finally {
        clearTimeout(timer);
    }
}

interface MissingItem {
    key: string;
    id: string;
    parent?: Question;
    partIndex?: number;
    question: Question;
    missing: Array<"hint" | "explanation">;
}

function collectMissingHintExp(scope: "lesson" | "topic" | "course" | "all", needHint: boolean, needExp: boolean): MissingItem[] {
    const qIds = new Set<string>();
    const addLesson = (lid: string) => {
        lessons.get(lid)?.questions.forEach((qid) => qIds.add(qid));
    };
    if (scope === "lesson" && curLesson()) {
        curLesson()!.questions.forEach((qid) => qIds.add(qid));
    } else if (scope === "topic" && curTopic()) {
        curTopic()!.lessons.forEach(addLesson);
    } else if (scope === "course" && curCourse()) {
        curCourse()!.topics.forEach((t) => t.lessons.forEach(addLesson));
    } else {
        for (const qid of questions.keys()) qIds.add(qid);
    }

    const out: MissingItem[] = [];
    for (const qid of qIds) {
        const q = questions.get(qid);
        if (!q) continue;
        if (q.type === "multimaths" || q.type === "multistep") {
            const entries = getPartEntries(q, questions);
            entries.forEach((pe, pi) => {
                const miss: Array<"hint" | "explanation"> = [];
                if (needHint && !pe.question.hint.trim()) miss.push("hint");
                if (needExp && !pe.question.explanation.trim()) miss.push("explanation");
                if (miss.length) {
                    out.push({ key: `${q.id}::${pi}`, id: pe.question.id, parent: q, partIndex: pi, question: pe.question, missing: miss });
                }
            });
        } else {
            const miss: Array<"hint" | "explanation"> = [];
            if (needHint && !q.hint.trim()) miss.push("hint");
            if (needExp && !q.explanation.trim()) miss.push("explanation");
            if (miss.length) {
                out.push({ key: q.id, id: q.id, question: q, missing: miss });
            }
        }
    }
    return out;
}

const settings = loadSettings();
let T: Theme = THEMES[settings.theme];
let courses = loadCoursesStore();
let lessons = loadLessonsStore();
let questions = loadQuestionsStore();

let viewMode: ViewMode = "browse";
let level: Level = "courses";
let cIdx = 0;
let tIdx = 0;
let lIdx = 0;
let qIdx = 0;
let pIdx = 0;
let filterText = "";
let lastSample: ReturnType<typeof sampleVariables> | null = null;

let editorTitle = "";
let editorFields: EditorField[] = [];
let editorFocus = 0;
let editorScroll = 0;
let editorDirty = false;
let editorSaveFn: (() => string | null) | null = null;
let editorLivePreviewFn: (() => string[]) | null = null;
let editorHint = "";
let editorConfirmLeave = false;
let editorReturnFn: (() => void) | null = null;
let editorAiAutofillFn: (() => void) | null = null;

let promptTitle = "";
let promptField: EditorField | null = null;
let promptResolve: ((v: string | null) => void) | null = null;
let promptReturnView: ViewMode = "browse";

let pickerTitle = "";
let pickerItems: PickerItem[] = [];
let pickerIdx = 0;
let pickerScroll = 0;
let pickerConfirmFn: ((ids: string[]) => void) | null = null;

let orphanItems: OrphanItem[] = [];
let orphanFilter: "all" | "lesson" | "question" = "all";
let orphanIdx = 0;
let orphanScroll = 0;

let valIssues: ValidationIssue[] = [];
let valIdx = 0;
let valScroll = 0;

let jumpQuery = "";
let jumpIdx = 0;
let jumpScroll = 0;

let scrollOffset = 0;
let browseScroll = 0;
let logScroll = 0;
let diffText = "";
let diffScroll = 0;
let helpScroll = 0;

let pendingConfirm: { text: string; options: Array<{ key: string; label: string; run: () => void }> } | null = null;
let gPending = false;
let lastWasCR = false;

let clipboardQ: Question | null = null;
const undoStack: UndoEntry[] = [];
const activityLog: string[] = [];
const pendingChanges: PendingChange[] = [];

let syncStatus: "idle" | "queued" | "running" | "ok" | "err" = "idle";
let gitStatus: "idle" | "queued" | "running" | "ok" | "err" = "idle";
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let gitTimer: ReturnType<typeof setTimeout> | null = null;
let syncBusy = false;
let syncPending = false;
let gitBusy = false;
let gitPending = false;
let aiBusy = false;
let aiTicker: ReturnType<typeof setInterval> | null = null;
let aiStartMs = 0;
let statusMessage = "Ready";

function pushLog(msg: string) {
    const ts = new Date().toLocaleTimeString("en-GB", { hour12: false });
    activityLog.push(`[${ts}] ${msg}`);
    if (activityLog.length > 400) activityLog.shift();
}

loadErrors.forEach((e) => pushLog(`LOAD ERROR: ${e}`));

const screen = blessed.screen({ smartCSR: true, title: "Nanostudy Studio", fullUnicode: true, autoPadding: false });
const bgBox = blessed.box({ top: 0, left: 0, width: "100%", height: "100%", style: { bg: T.bg, fg: T.fg } });
const headerBox = blessed.box({ top: 0, left: 0, width: "100%", height: 1, tags: true, style: { bg: T.headerBg, fg: T.headerFg, bold: true } });
const listBox = blessed.box({
    top: 1,
    left: 0,
    width: "35%",
    height: "100%-3",
    border: { type: "line" },
    tags: true,
    label: " Courses ",
    style: { bg: T.surface, fg: T.fg, border: { fg: T.accent }, label: { fg: T.accent, bold: true } },
});
const mainBox = blessed.box({
    top: 1,
    left: "35%",
    width: "65%",
    height: "100%-3",
    border: { type: "line" },
    tags: true,
    padding: { left: 1, right: 1 },
    label: " Preview ",
    style: { bg: T.surface, fg: T.fg, border: { fg: T.border }, label: { fg: T.muted, bold: true } },
});
const footerBox = blessed.box({ bottom: 0, left: 0, width: "100%", height: 2, tags: true, style: { bg: T.headerBg, fg: T.headerFg } });

for (const box of [headerBox, listBox, mainBox, footerBox]) {
    const orig = box.setContent.bind(box);
    box.setContent = function (content: string, noTags?: boolean, stripANSI?: boolean) {
        orig(content, noTags, stripANSI);
        if (typeof this.content === "string") {
            this.content = this.content.replace(/\{open\}/g, "{").replace(/\{close\}/g, "}");
        }
    };
}

screen.append(bgBox);
screen.append(headerBox);
screen.append(listBox);
screen.append(mainBox);
screen.append(footerBox);

function applyTheme() {
    T = THEMES[settings.theme];
    bgBox.style = { bg: T.bg, fg: T.fg };
    headerBox.style = { bg: T.headerBg, fg: T.headerFg, bold: true };
    listBox.style = { bg: T.surface, fg: T.fg, border: { fg: T.accent }, label: { fg: T.accent, bold: true } };
    mainBox.style = { bg: T.surface, fg: T.fg, border: { fg: viewMode === "browse" ? T.border : T.accent }, label: { fg: viewMode === "browse" ? T.muted : T.accent, bold: true } };
    footerBox.style = { bg: T.headerBg, fg: T.headerFg };
    renderAll();
}

const curCourse = () => courses[cIdx];
const curTopic = () => curCourse()?.topics[tIdx];
const curLessonId = () => curTopic()?.lessons[lIdx];
const curLesson = () => (curLessonId() ? lessons.get(curLessonId()!) : undefined);
const curQuestionId = () => curLesson()?.questions[qIdx];
const curQuestion = () => (curQuestionId() ? questions.get(curQuestionId()!) : undefined);
const curPartEntries = () => (curQuestion() ? getPartEntries(curQuestion()!, questions) : []);
const curPartEntry = () => curPartEntries()[pIdx];

function exec(cmd: string, args: string[], cwd: string): Promise<{ code: number; out: string; err: string }> {
    return new Promise((done) => {
        const ch = spawn(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
        let out = "";
        let err = "";
        ch.stdout.on("data", (d) => (out += d.toString()));
        ch.stderr.on("data", (d) => (err += d.toString()));
        ch.on("close", (code) => done({ code: code ?? 1, out: out.trim(), err: err.trim() }));
        ch.on("error", (e) => done({ code: 1, out: "", err: e.message }));
    });
}

function formatCommitMessage(changes: PendingChange[]): string {
    if (changes.length === 1) {
        const ch = changes[0];
        return `content(${ch.scope}): ${ch.action} ${ch.target}`;
    }
    const scopes = Array.from(new Set(changes.map((c) => c.scope)));
    const subjectScope = scopes.length === 1 ? scopes[0] : `${scopes.length} scopes`;
    const uniqueLines = Array.from(new Set(changes.map((c) => `- ${c.action} ${c.scope}: ${c.target}`)));
    return `content(${subjectScope}): ${uniqueLines.length} change(s)\n\n${uniqueLines.slice(0, 20).join("\n")}`;
}

function queuePipeline(action: string, scope: string, target: string) {
    pendingChanges.push({ action, scope, target });
    if (settings.autoGit) {
        gitStatus = "queued";
        if (gitTimer) clearTimeout(gitTimer);
        gitTimer = setTimeout(() => void runGit(), settings.debounceMs);
    }
    if (settings.autoSync) {
        syncStatus = "queued";
        if (syncTimer) clearTimeout(syncTimer);
        syncTimer = setTimeout(() => void runSync(), settings.debounceMs + 350);
    }
    renderHeader();
}

async function runSync() {
    if (syncBusy) {
        syncPending = true;
        return;
    }
    if (!existsSync(settings.syncScript)) {
        syncStatus = "err";
        pushLog(`DB sync script missing: ${settings.syncScript}`);
        setStatus(`Sync script missing: ${settings.syncScript}`);
        return;
    }
    syncBusy = true;
    syncStatus = "running";
    renderHeader();
    const args = ["run", settings.syncScript, CONTENT_DIR];
    if (settings.noPrune) args.push("--no-prune");
    const res = await exec("bun", args, process.cwd());
    syncBusy = false;
    syncStatus = res.code === 0 ? "ok" : "err";
    const summary = (res.out || res.err).split("\n").filter(Boolean).slice(-1)[0] ?? "done";
    pushLog(res.code === 0 ? `DB sync ok: ${summary}` : `DB sync FAILED: ${res.err || res.out}`);
    setStatus(res.code === 0 ? `DB synced (${summary})` : `DB sync failed — press L for details`);
    if (syncPending) {
        syncPending = false;
        void runSync();
    }
}

async function runGit(manualSubject?: string) {
    if (gitBusy) {
        gitPending = true;
        return;
    }
    if (!existsSync(join(REPO_ROOT, ".git"))) {
        gitStatus = "idle";
        pushLog(`Git skipped: no .git in ${REPO_ROOT}`);
        renderHeader();
        return;
    }
    gitBusy = true;
    gitStatus = "running";
    renderHeader();

    const batch = pendingChanges.splice(0, pendingChanges.length);
    const msg = batch.length ? formatCommitMessage(batch) : (manualSubject ?? "content(manual): sync working tree");

    const addRes = await exec("git", ["add", "-A"], REPO_ROOT);
    if (addRes.code !== 0) {
        gitStatus = "err";
        pushLog(`Git add FAILED: ${addRes.err || addRes.out}`);
        gitBusy = false;
        renderHeader();
        return;
    }
    const st = await exec("git", ["status", "--porcelain"], REPO_ROOT);
    if (st.out) {
        const cm = await exec("git", ["commit", "-m", msg], REPO_ROOT);
        if (cm.code !== 0) {
            gitStatus = "err";
            pushLog(`Git commit FAILED: ${cm.err || cm.out}`);
            setStatus("Git commit failed — press L for details");
            gitBusy = false;
            renderHeader();
            return;
        }
        pushLog(`Git commit ok: ${msg.split("\n")[0]}`);
    } else {
        pushLog("Git commit skipped: nothing staged");
    }

    if (settings.autoPush) {
        const up = await exec("git", ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"], REPO_ROOT);
        if (up.code !== 0) {
            gitStatus = "err";
            pushLog(`Git upstream missing: ${up.err || up.out}`);
            setStatus("Git has no upstream branch — press L");
        } else {
            const pl = await exec("git", ["pull", "--rebase", "--autostash"], REPO_ROOT);
            if (pl.code !== 0) {
                gitStatus = "err";
                pushLog(`Git pull FAILED: ${pl.err || pl.out}`);
                setStatus("Git pull failed — press L for details");
            } else {
                const ps = await exec("git", ["push"], REPO_ROOT);
                if (ps.code !== 0) {
                    gitStatus = "err";
                    pushLog(`Git push FAILED: ${ps.err || ps.out}`);
                    setStatus("Git push failed — press L for details");
                } else {
                    gitStatus = "ok";
                    pushLog("Git push ok");
                    setStatus("Git committed & pushed");
                }
            }
        }
    } else {
        gitStatus = "ok";
        setStatus("Git committed (push disabled)");
    }

    gitBusy = false;
    renderHeader();
    if (gitPending || pendingChanges.length) {
        gitPending = false;
        void runGit();
    }
}

async function openDiffView() {
    viewMode = "diff";
    diffScroll = 0;
    const st = existsSync(join(REPO_ROOT, ".git")) ? await exec("git", ["status", "-sb"], REPO_ROOT) : { out: "No .git repo in nanostudy-content", err: "", code: 1 };
    const lg = existsSync(join(REPO_ROOT, ".git")) ? await exec("git", ["log", "-n", "5", "--oneline"], REPO_ROOT) : { out: "", err: "", code: 1 };
    const df = existsSync(join(REPO_ROOT, ".git")) ? await exec("git", ["diff", "--stat"], REPO_ROOT) : { out: "", err: "", code: 1 };
    const dfFull = existsSync(join(REPO_ROOT, ".git")) ? await exec("git", ["diff"], REPO_ROOT) : { out: "", err: "", code: 1 };
    diffText = [
        "=== STATUS ===",
        st.out || st.err,
        "",
        "=== RECENT COMMITS ===",
        lg.out || lg.err || "(none)",
        "",
        "=== DIFF STAT ===",
        df.out || "(clean)",
        "",
        "=== DIFF ===",
        dfFull.out.slice(0, 12000) || "(no unstaged diff)",
    ].join("\n");
    renderAll();
}

function setStatus(msg: string) {
    statusMessage = msg;
    renderFooter();
    screen.render();
}

function pill(label: string, state: "idle" | "queued" | "running" | "ok" | "err"): string {
    const col = state === "ok" ? T.ok : state === "running" || state === "queued" ? T.warn : state === "err" ? T.err : T.muted;
    const dot = state === "ok" ? "●" : state === "running" ? "◐" : state === "queued" ? "○" : state === "err" ? "✕" : "·";
    return `{${col}-fg}${dot} ${label}{/${col}-fg}`;
}

function typeBadge(type: QuestionType): string {
    const col = type === "basic" ? T.badgeBasic : type === "cloze" ? T.badgeCloze : type === "maths" ? T.badgeMaths : T.badgeMulti;
    return `{${col}-fg}[${type}]{/${col}-fg}`;
}

function renderHeader() {
    const crumb = ["curriculum"];
    if (level !== "courses" && curCourse()) crumb.push(curCourse()!.id);
    if ((level === "lessons" || level === "questions" || level === "parts") && curTopic()) crumb.push(curTopic()!.topic_id);
    if ((level === "questions" || level === "parts") && curLesson()) crumb.push(curLesson()!.id);
    if (level === "parts" && curQuestion()) crumb.push(curQuestion()!.id);
    const aiPill = aiBusy ? `  {${T.warn}-fg}◐ ai ${((Date.now() - aiStartMs) / 1000).toFixed(1)}s{/}` : "";
    const errPill = loadErrors.length ? `  {${T.err}-fg}▲ ${loadErrors.length} err{/}` : "";
    const left = ` {${T.accent}-fg}◆{/} {bold}Nanostudy{/bold}  {${T.muted}-fg}│{/}  ${crumb.map(esc).join(` {${T.muted}-fg}›{/} `)}`;
    const right = `${pill("git", gitStatus)}  ${pill("db", syncStatus)}${aiPill}${errPill} `;
    const plainLen = left.replace(/\{[^}]+\}/g, "").length + right.replace(/\{[^}]+\}/g, "").length;
    const gap = Math.max(1, (Number(screen.width) || 100) - plainLen);
    headerBox.setContent(`${left}${" ".repeat(gap)}${right}`);
}

function renderFooter() {
    if (pendingConfirm) {
        const opts = pendingConfirm.options.map((o) => `{${T.accent}-fg}[${o.key}]{/} ${esc(o.label)}`).join("   ");
        footerBox.setContent(` {${T.warn}-fg}{bold}${esc(pendingConfirm.text)}{/bold}{/}\n ${opts}   {${T.muted}-fg}[Esc] cancel{/}`);
        return;
    }
    let hints = "";
    if (viewMode === "browse") {
        hints = [
            `{${T.accent}-fg}l/Enter{/} open`,
            `{${T.accent}-fg}h{/} back`,
            `{${T.accent}-fg}e{/} edit`,
            `{${T.accent}-fg}a{/} add`,
            `{${T.accent}-fg}o{/} link`,
            `{${T.accent}-fg}d{/} del`,
            `{${T.accent}-fg}A{/} AI`,
            `{${T.accent}-fg}I{/} import`,
            `{${T.accent}-fg}B{/} bulk hints`,
            `{${T.accent}-fg}S{/} split`,
            `{${T.accent}-fg}F{/} fmt`,
            `{${T.accent}-fg}X{/} unused`,
            `{${T.accent}-fg}V{/} check`,
            `{${T.accent}-fg}D{/} db`,
            `{${T.accent}-fg}G{/} git`,
            `{${T.accent}-fg},{/} cfg`,
            `{${T.accent}-fg}L{/} log`,
            `{${T.accent}-fg}?{/} help`,
        ].join(" ");
    } else if (viewMode === "editor") {
        hints = editorHint || `{${T.accent}-fg}Tab/S-Tab{/} field  {${T.accent}-fg}Arrows{/} cursor  {${T.accent}-fg}Alt+1..9{/} [[var]]  {${T.accent}-fg}Ctrl+S{/} save  {${T.accent}-fg}Ctrl+D{/} save & exit  {${T.accent}-fg}Esc{/} back`;
    } else if (viewMode === "prompt") {
        hints = `{${T.accent}-fg}Enter{/} submit  {${T.accent}-fg}Arrows/Home/End{/} cursor  {${T.accent}-fg}Esc{/} cancel`;
    } else if (viewMode === "orphans") {
        hints = `{${T.accent}-fg}j/k{/} move  {${T.accent}-fg}Space{/} tick  {${T.accent}-fg}a{/} all  {${T.accent}-fg}Tab{/} filter  {${T.accent}-fg}d{/} del ticked  {${T.accent}-fg}D{/} del all shown  {${T.accent}-fg}Esc{/} back`;
    } else if (viewMode === "picker") {
        hints = `{${T.accent}-fg}j/k{/} move  {${T.accent}-fg}Space{/} toggle  {${T.accent}-fg}Enter{/} confirm  {${T.accent}-fg}Esc{/} cancel`;
    } else if (viewMode === "validator") {
        hints = `{${T.accent}-fg}j/k{/} move  {${T.accent}-fg}Enter{/} jump to issue  {${T.accent}-fg}r{/} rerun  {${T.accent}-fg}Esc{/} back`;
    } else if (viewMode === "jump") {
        hints = `{${T.accent}-fg}type{/} filter  {${T.accent}-fg}Up/Down{/} select  {${T.accent}-fg}Enter{/} jump  {${T.accent}-fg}Esc{/} cancel`;
    } else {
        hints = `{${T.accent}-fg}j/k/PgUp/PgDn{/} scroll  {${T.accent}-fg}Esc/q{/} back`;
    }
    const dirtyTag = viewMode === "editor" && editorDirty ? `{${T.warn}-fg}[modified]{/} ` : "";
    footerBox.setContent(` ${dirtyTag}{bold}${esc(statusMessage)}{/bold}\n ${hints}`);
}

interface FilteredRow {
    realIdx: number;
    label: string;
    hay: string;
}

function getFilteredRows(): FilteredRow[] {
    const out: FilteredRow[] = [];
    if (level === "courses") {
        courses.forEach((c, i) => {
            out.push({
                realIdx: i,
                hay: `${c.title} ${c.id} ${c.exam_board}`,
                label: `{bold}${esc(c.title)}{/bold} {${T.muted}-fg}(${c.topics.length}t){/}`,
            });
        });
    } else if (level === "topics") {
        curCourse()?.topics.forEach((t, i) => {
            out.push({
                realIdx: i,
                hay: `${t.title} ${t.topic_id}`,
                label: `{bold}${esc(t.title)}{/bold} {${T.muted}-fg}(${t.lessons.length}l){/}`,
            });
        });
    } else if (level === "lessons") {
        curTopic()?.lessons.forEach((lid, i) => {
            const l = lessons.get(lid);
            const tag = l ? `{${T.muted}-fg}(${l.questions.length}q){/}` : `{${T.err}-fg}[missing]{/}`;
            out.push({
                realIdx: i,
                hay: `${l?.title ?? ""} ${lid}`,
                label: `${esc(l?.title ?? lid)} ${tag}`,
            });
        });
    } else if (level === "questions") {
        curLesson()?.questions.forEach((qid, i) => {
            const q = questions.get(qid);
            if (!q) {
                out.push({ realIdx: i, hay: qid, label: `{${T.err}-fg}[missing]{/} ${esc(qid)}` });
                return;
            }
            const missingFlag =
                q.type !== "multimaths" && q.type !== "multistep" && (!q.hint.trim() || !q.explanation.trim())
                    ? ` {${T.warn}-fg}!{/}`
                    : "";
            out.push({
                realIdx: i,
                hay: `${q.id} ${q.type} ${q.prompt}`,
                label: `${typeBadge(q.type)} ${esc(q.id)}${missingFlag}`,
            });
        });
    } else if (level === "parts") {
        curPartEntries().forEach((pe, i) => {
            const missingFlag = !pe.question.hint.trim() || !pe.question.explanation.trim() ? ` {${T.warn}-fg}!{/}` : "";
            out.push({
                realIdx: i,
                hay: `${pe.question.id} ${pe.question.type} ${pe.question.prompt}`,
                label: `${typeBadge(pe.question.type)} ${esc(pe.question.id)}${pe.inline ? "" : ` {${T.muted}-fg}lnk{/}`}${missingFlag}`,
            });
        });
    }
    if (!filterText.trim()) return out;
    const needle = filterText.toLowerCase();
    return out.filter((r) => r.hay.toLowerCase().includes(needle));
}

function getLevelIdx(): number {
    if (level === "courses") return cIdx;
    if (level === "topics") return tIdx;
    if (level === "lessons") return lIdx;
    if (level === "questions") return qIdx;
    return pIdx;
}

function setLevelIdx(v: number) {
    if (level === "courses") cIdx = v;
    else if (level === "topics") tIdx = v;
    else if (level === "lessons") lIdx = v;
    else if (level === "questions") qIdx = v;
    else pIdx = v;
}

function clampSelection() {
    const rows = getFilteredRows();
    if (!rows.length) {
        setLevelIdx(0);
        return;
    }
    const cur = getLevelIdx();
    if (!rows.some((r) => r.realIdx === cur)) {
        setLevelIdx(rows[0].realIdx);
    }
}

function renderBrowse() {
    listBox.show();
    listBox.left = 0;
    listBox.width = "35%";
    mainBox.left = "35%";
    mainBox.width = "65%";
    mainBox.style.border = { fg: T.border };
    mainBox.style.label = { fg: T.muted, bold: true };
    clampSelection();

    const rows = getFilteredRows();
    const listH = Math.max(1, (Number(listBox.height) || 20) - 2);
    const listW = Math.max(10, (Number(listBox.width) || 35) - 2);
    const curReal = getLevelIdx();
    const selPos = Math.max(0, rows.findIndex((r) => r.realIdx === curReal));
    if (selPos < scrollOffset) scrollOffset = selPos;
    if (selPos >= scrollOffset + listH) scrollOffset = selPos - listH + 1;
    const slice = rows.slice(scrollOffset, scrollOffset + listH);
    listBox.setLabel(` ${level.toUpperCase()} (${rows.length})${filterText ? ` /${esc(filterText)}` : ""} `);
    const rendered = slice.map((r, i) => {
        const isSel = scrollOffset + i === selPos;
        const prefix = isSel ? `▸ ` : `  `;
        const body = `${prefix}${r.label}`;
        return isSel ? `{${T.accentBg}-bg}{${T.accentFg}-fg}${body}${" ".repeat(Math.max(0, listW - body.replace(/\{[^}]+\}/g, "").length))}{/}` : body;
    });
    listBox.setContent(rendered.length ? rendered.join("\n") : `{${T.muted}-fg}  (empty — press a to add){/}`);

    const lines: string[] = [];
    const hr = `{${T.border}-fg}${"─".repeat(Math.max(10, (Number(mainBox.width) || 60) - 6))}{/}`;
    if (level === "courses" && curCourse()) {
        const c = curCourse()!;
        const tCount = c.topics.length;
        const lSet = new Set<string>();
        const qSet = new Set<string>();
        c.topics.forEach((t) =>
            t.lessons.forEach((lid) => {
                lSet.add(lid);
                lessons.get(lid)?.questions.forEach((qid) => qSet.add(qid));
            }),
        );
        lines.push(
            `{${T.accent}-fg}{bold}${esc(c.title)}{/bold}{/}`,
            `{${T.muted}-fg}ID:{/} ${esc(c.id)}   {${T.muted}-fg}Level:{/} ${esc(c.level || "—")}   {${T.muted}-fg}Board:{/} ${esc(c.exam_board || "—")}`,
            `{${T.muted}-fg}Grade scale:{/} ${esc(c.grade_scale || "—")}`,
            hr,
            `Topics: ${tCount}   Unique lessons: ${lSet.size}   Unique questions: ${qSet.size}`,
            "",
            `{bold}Topics{/bold}`,
            ...c.topics.slice(0, 20).map((t, i) => `  {${T.muted}-fg}${i + 1}.{/} ${esc(t.title)} {${T.muted}-fg}(${t.lessons.length} lessons){/}`),
        );
    } else if (level === "topics" && curTopic()) {
        const t = curTopic()!;
        lines.push(
            `{${T.accent}-fg}{bold}${esc(t.title)}{/bold}{/}`,
            `{${T.muted}-fg}File:{/} ${esc(relative(CONTENT_DIR, t.filePath))}   {${T.muted}-fg}ID:{/} ${esc(t.topic_id)}`,
            hr,
            `{bold}Linked lessons (${t.lessons.length}){/bold}`,
            ...t.lessons.slice(0, 24).map((lid, i) => {
                const l = lessons.get(lid);
                return `  {${T.muted}-fg}${i + 1}.{/} ${l ? esc(l.title) : `{${T.err}-fg}${esc(lid)} (missing){/}`} {${T.muted}-fg}[${esc(lid)} · ${l?.questions.length ?? 0}q]{/}`;
            }),
        );
    } else if (level === "lessons" && curLesson()) {
        const l = curLesson()!;
        lines.push(
            `{${T.accent}-fg}{bold}${esc(l.title)}{/bold}{/}`,
            `{${T.muted}-fg}File:{/} lessons/${esc(l.id)}.json5`,
            `{${T.muted}-fg}Prerequisites:{/} ${esc(l.prerequisites.join(", ") || "None")}`,
            hr,
            `{bold}read_content{/bold}`,
            l.read_content ? esc(l.read_content) : `{${T.muted}-fg}(empty){/}`,
            "",
            `{bold}Linked questions (${l.questions.length}){/bold}`,
            ...l.questions.slice(0, 20).map((qid, i) => {
                const q = questions.get(qid);
                return `  {${T.muted}-fg}${i + 1}.{/} ${q ? `${typeBadge(q.type)} ${esc(q.id)}` : `{${T.err}-fg}[missing]{/} ${esc(qid)}`}`;
            }),
        );
    } else if ((level === "questions" && curQuestion()) || (level === "parts" && curPartEntry())) {
        const formatAnswers = (target: Question, env: Record<string, string>) => {
            if (target.type === "cloze") {
                const blanks = (target.answers as string[][] | undefined) ?? [];
                return blanks.map((b, i) => `  [${i + 1}] ${b.map((a) => `${escVars(a)} {${T.muted}-fg}→{/} {${T.ok}-fg}${esc(interpolate(a, env))}{/}`).join("  |  ")}`);
            }
            const ans = (target.answers as string[] | undefined) ?? [];
            if (!ans.length) return [`  {${T.err}-fg}(none){/}`];
            return ans.map((a) => `  • ${escVars(a)}  {${T.muted}-fg}→{/}  {${T.ok}-fg}${esc(interpolate(a, env))}{/}`);
        };

        const renderFullCard = (target: Question, parentQ?: Question, map?: Record<string, string>, labelPrefix = "") => {
            const sample = lastSample ?? sampleVariables(target, parentQ, map);
            const hasVars = (target.constrained.length + target.derived.length + (parentQ?.constrained.length ?? 0) + (parentQ?.derived.length ?? 0)) > 0;
            const boxW = Math.max(24, (Number(mainBox.width) || 90) - 10);
            const bar = "─".repeat(boxW);

            lines.push(
                `${labelPrefix}${typeBadge(target.type)}  {${T.accent}-fg}{bold}${esc(target.id)}{/bold}{/}  {${T.muted}-fg}${target.marks} mark(s)${target.marking_type ? ` · ${esc(target.marking_type)}` : ""}{/}`,
                hr,
                `{bold}Prompt (template){/}`,
                ...wrapText(target.prompt || "(empty)", boxW).map((l) => `  ${escVars(l)}`),
            );

            if (hasVars) {
                const interpPrompt = interpolate(target.prompt, sample.env);
                lines.push(
                    "",
                    `{${T.ok}-fg}┌─ Rendered preview (${sample.constraintOk ? "ok" : "CONSTRAINTS FAILED"}) ${"─".repeat(Math.max(1, boxW - 32))}┐{/}`,
                    ...wrapText(interpPrompt, boxW - 2).map((l) => `{${T.ok}-fg}│{/} ${esc(l)}${" ".repeat(Math.max(0, boxW - 2 - l.length))} {${T.ok}-fg}│{/}`),
                    `{${T.ok}-fg}└${bar}┘{/}`,
                );
            }

            lines.push("", `{bold}Hint{/}`);
            if (target.hint) {
                lines.push(`  tpl: ${escVars(target.hint)}`);
                if (hasVars) lines.push(`  val: {${T.ok}-fg}${esc(interpolate(target.hint, sample.env))}{/}`);
            } else {
                lines.push(`  {${T.warn}-fg}(missing){/}`);
            }

            lines.push("", `{bold}Explanation{/}`);
            if (target.explanation) {
                wrapText(target.explanation, boxW - 5).forEach((l) => lines.push(`  tpl: ${escVars(l)}`));
                if (hasVars) {
                    wrapText(interpolate(target.explanation, sample.env), boxW - 5).forEach((l) =>
                        lines.push(`  val: {${T.ok}-fg}${esc(l)}{/}`),
                    );
                }
            } else {
                lines.push(`  {${T.warn}-fg}(missing){/}`);
            }

            if (target.type !== "multimaths" && target.type !== "multistep") {
                lines.push("", `{bold}Answers{/}`, ...formatAnswers(target, sample.env));
            }

            if (hasVars) {
                let n = 1;
                lines.push("", `{bold}Variables{/}`);
                parentQ?.constrained.forEach((v) => lines.push(`  {${T.accent}-fg}${n++}.{/} ${escVars(`[[${v.name}]]`)} {${T.muted}-fg}parent ${v.min}..${v.max} → ${esc(sample.env[v.name] ?? "?")}{/}`));
                parentQ?.derived.forEach((v) => lines.push(`  {${T.accent}-fg}${n++}.{/} ${escVars(`[[${v.name}]]`)} = ${escVars(v.expression)} {${T.muted}-fg}parent → ${esc(sample.env[v.name] ?? "?")}{/}`));
                target.constrained.forEach((v) => lines.push(`  {${T.accent}-fg}${n++}.{/} ${escVars(`[[${v.name}]]`)} ${v.min}..${v.max} step ${v.step ?? 1}${v.exclude.length ? ` excl [${v.exclude.join(",")}]` : ""} {${T.ok}-fg}→ ${esc(sample.env[v.name] ?? "?")}{/}`));
                target.derived.forEach((v) => lines.push(`  {${T.accent}-fg}${n++}.{/} ${escVars(`[[${v.name}]]`)} = ${escVars(v.expression)} {${T.ok}-fg}→ ${esc(sample.env[v.name] ?? "?")}{/}`));
            }
            if (target.constraints.length) {
                lines.push("", `{bold}Constraints{/}`, ...target.constraints.map((c) => `  • ${escVars(c)}`));
            }
        };

        if (level === "parts" && curPartEntry()) {
            const pe = curPartEntry()!;
            renderFullCard(pe.question, curQuestion(), pe.variable_mapping);
            if (pe.variable_mapping && Object.keys(pe.variable_mapping).length) {
                lines.push("", `{bold}variable_mapping{/}`, ...Object.entries(pe.variable_mapping).map(([k, v]) => `  ${escVars(`[[${k}]]`)} → ${escVars(`[[${v}]]`)}`));
            }
        } else if (curQuestion()) {
            const q = curQuestion()!;
            renderFullCard(q);
            if (q.type === "multimaths" || q.type === "multistep") {
                const parts = getPartEntries(q, questions);
                parts.forEach((pe, i) => {
                    lines.push("", hr, "");
                    renderFullCard(pe.question, q, pe.variable_mapping, `{${T.accent}-fg}Step ${i + 1}:{/} `);
                });
            }
        }
    } else {
        lines.push(`{${T.muted}-fg}Select an item or press {bold}a{/bold} to create one.{/}`);
    }

    const viewH = Math.max(1, (Number(mainBox.height) || 24) - 2);
    const maxScroll = Math.max(0, lines.length - viewH);
    if (browseScroll > maxScroll) browseScroll = maxScroll;
    mainBox.setLabel(` Preview${maxScroll > 0 ? ` (${browseScroll + 1}/${maxScroll + 1})` : ""} `);
    mainBox.setContent(lines.slice(browseScroll, browseScroll + viewH).join("\n"));
}

function getCursorRowCol(text: string, cursor: number): { row: number; col: number; lines: string[] } {
    const lines = text.split("\n");
    let left = Math.max(0, Math.min(text.length, cursor));
    for (let i = 0; i < lines.length; i++) {
        if (left <= lines[i].length) return { row: i, col: left, lines };
        left -= lines[i].length + 1;
    }
    return { row: lines.length - 1, col: lines[lines.length - 1].length, lines };
}

function rowColToCursor(lines: string[], row: number, col: number): number {
    const r = Math.max(0, Math.min(lines.length - 1, row));
    let pos = 0;
    for (let i = 0; i < r; i++) pos += lines[i].length + 1;
    return pos + Math.max(0, Math.min(lines[r].length, col));
}

function renderSingleLine(val: string, cursor: number, scrollX: number, width: number, focused: boolean): { text: string; scrollX: number } {
    const w = Math.max(6, width);
    let sx = scrollX;
    if (cursor < sx) sx = cursor;
    if (cursor >= sx + w) sx = cursor - w + 1;
    const vis = val.slice(sx, sx + w);
    if (!focused) {
        return { text: esc(vis) + " ".repeat(Math.max(0, w - vis.length)), scrollX: sx };
    }
    const rel = Math.max(0, cursor - sx);
    const before = vis.slice(0, rel);
    const ch = vis[rel] ?? " ";
    const after = vis.slice(rel + 1);
    const pad = Math.max(0, w - vis.length - (rel >= vis.length ? 1 : 0));
    return {
        text: `${esc(before)}{inverse}${esc(ch)}{/inverse}${esc(after)}${" ".repeat(pad)}`,
        scrollX: sx,
    };
}

function mapCursorToWrapped(text: string, cursor: number, width: number): { wLines: string[]; wRow: number; wCol: number } {
    const w = Math.max(8, width);
    const wLines: string[] = [];
    let wRow = 0;
    let wCol = 0;
    let remaining = Math.max(0, Math.min(text.length, cursor));
    let found = false;

    const paras = text.split("\n");
    for (let pi = 0; pi < paras.length; pi++) {
        const para = paras[pi];
        if (!para.length) {
            if (!found && remaining === 0) {
                wRow = wLines.length;
                wCol = 0;
                found = true;
            }
            wLines.push("");
            if (pi < paras.length - 1) remaining -= 1;
            continue;
        }
        let offset = 0;
        while (offset < para.length) {
            let len = Math.min(w, para.length - offset);
            let skip = 0;
            if (offset + len < para.length) {
                const sp = para.lastIndexOf(" ", offset + len);
                if (sp > offset) {
                    len = sp - offset;
                    skip = 1;
                }
            }
            if (!found && remaining <= len) {
                wRow = wLines.length;
                wCol = Math.max(0, Math.min(len, remaining));
                found = true;
            }
            wLines.push(para.slice(offset, offset + len));
            remaining -= len + skip;
            offset += len + skip;
        }
        if (pi < paras.length - 1) remaining -= 1;
    }
    if (!found) {
        wRow = Math.max(0, wLines.length - 1);
        wCol = wLines[wRow]?.length ?? 0;
    }
    return { wLines, wRow, wCol };
}

function renderMultiline(f: EditorField, width: number, height: number, focused: boolean): string[] {
    const w = Math.max(8, width);
    const h = Math.max(1, height);
    const { wLines, wRow, wCol } = mapCursorToWrapped(f.value, f.cursor, w);
    if (focused) {
        if (wRow < f.scrollY) f.scrollY = wRow;
        if (wRow >= f.scrollY + h) f.scrollY = wRow - h + 1;
    }
    const out: string[] = [];
    for (let i = 0; i < h; i++) {
        const li = f.scrollY + i;
        if (li >= wLines.length) {
            out.push(`{${T.bg}-bg}${" ".repeat(w)}{/}`);
            continue;
        }
        const vis = wLines[li];
        if (focused && li === wRow) {
            const rel = Math.max(0, Math.min(vis.length, wCol));
            const before = vis.slice(0, rel);
            const ch = vis[rel] ?? " ";
            const after = vis.slice(rel + 1);
            const pad = Math.max(0, w - vis.length - (rel >= vis.length ? 1 : 0));
            out.push(`{${T.bg}-bg}${esc(before)}{inverse}${esc(ch)}{/inverse}${esc(after)}${" ".repeat(pad)}{/}`);
        } else {
            out.push(`{${T.bg}-bg}${esc(vis)}${" ".repeat(Math.max(0, w - vis.length))}{/}`);
        }
    }
    return out;
}

function expandMainFull(label: string) {
    listBox.hide();
    mainBox.left = 0;
    mainBox.width = "100%";
    mainBox.style.border = { fg: T.accent };
    mainBox.style.label = { fg: T.accent, bold: true };
    mainBox.setLabel(` ${label} `);
}

function renderEditor() {
    expandMainFull(editorTitle);
    const innerW = Math.max(20, (Number(mainBox.width) || 90) - 6);
    const viewH = Math.max(6, (Number(mainBox.height) || 24) - 2);

    const blocks: Array<{ start: number; height: number; lines: string[] }> = [];
    let y = 0;
    const varNames = getLiveVarNames();

    if (varNames.length && editorFields.some((f) => f.allowVars)) {
        const bar = `{${T.muted}-fg}Vars:{/} ` + varNames.slice(0, 9).map((v, i) => `{${T.accent}-fg}Alt+${i + 1}{/}:[[${esc(v)}]]`).join("  ");
        blocks.push({ start: y, height: 2, lines: [bar, `{${T.border}-fg}${"─".repeat(innerW)}{/}`] });
        y += 2;
    }

    const focusTopByIdx: number[] = [];
    const focusBotByIdx: number[] = [];

    editorFields.forEach((f, idx) => {
        const focused = idx === editorFocus;
        const lines: string[] = [];
        const tag = focused ? `{${T.accent}-fg}{bold}▸ ${esc(f.label)}{/bold}{/}` : `{${T.muted}-fg}  ${esc(f.label)}{/}`;
        const rightHelp = f.help ? `  {${T.muted}-fg}(${esc(f.help)}){/}` : "";
        lines.push(`${tag}${rightHelp}`);

        if (f.kind === "multiline") {
            const boxLines = renderMultiline(f, innerW - 2, f.height, focused);
            boxLines.forEach((bl) => lines.push(`  ${bl}`));
        } else if (f.kind === "text" || f.kind === "number") {
            const res = renderSingleLine(f.value, f.cursor, f.scrollX, innerW - 2, focused);
            f.scrollX = res.scrollX;
            lines.push(`  {${T.bg}-bg}${res.text}{/}`);
        } else if (f.kind === "enum") {
            const opts = (f.options ?? [])
                .map((o) => (o === f.value ? `{${T.accentBg}-bg}{${T.accentFg}-fg} ${esc(o || "(default)")} {/}` : `{${T.muted}-fg} ${esc(o || "(default)")} {/}`))
                .join(" ");
            lines.push(`  ${opts}`);
        } else if (f.kind === "bool") {
            const on = f.value === "true";
            lines.push(`  ${on ? `{${T.ok}-fg}[✓] true{/}` : `{${T.muted}-fg}[ ] false{/}`}`);
        } else if (f.kind === "action") {
            lines.push(focused ? `  {${T.accentBg}-bg}{${T.accentFg}-fg}{bold}  [ ${esc(f.value)} ]  {/bold}{/}` : `  {${T.accent}-fg}[ ${esc(f.value)} ]{/}`);
        }
        lines.push("");
        focusTopByIdx.push(y);
        focusBotByIdx.push(y + lines.length - 1);
        blocks.push({ start: y, height: lines.length, lines });
        y += lines.length;
    });

    if (editorLivePreviewFn) {
        const previewLines = editorLivePreviewFn();
        if (previewLines.length) {
            blocks.push({ start: y, height: previewLines.length + 1, lines: [`{${T.border}-fg}${"─".repeat(innerW)}{/}`, ...previewLines] });
        }
    }

    const fTop = focusTopByIdx[editorFocus] ?? 0;
    const fBot = focusBotByIdx[editorFocus] ?? 0;
    if (fTop < editorScroll) editorScroll = fTop;
    if (fBot >= editorScroll + viewH) editorScroll = fBot - viewH + 1;
    if (editorScroll < 0) editorScroll = 0;

    const allLines = blocks.flatMap((b) => b.lines);
    mainBox.setContent(allLines.slice(editorScroll, editorScroll + viewH).join("\n"));
}

function renderPrompt() {
    expandMainFull(promptTitle);
    if (!promptField) return;
    const innerW = Math.max(20, (Number(mainBox.width) || 90) - 6);
    const lines: string[] = ["", `{bold}${esc(promptField.label)}{/bold}`, ""];
    const res = renderSingleLine(promptField.value, promptField.cursor, promptField.scrollX, innerW - 2, true);
    promptField.scrollX = res.scrollX;
    lines.push(`  {${T.bg}-bg}${res.text}{/}`, "", `{${T.muted}-fg}Enter submit   Esc cancel{/}`);
    mainBox.setContent(lines.join("\n"));
}

function renderPicker() {
    expandMainFull(pickerTitle);
    const viewH = Math.max(4, (Number(mainBox.height) || 24) - 4);
    if (pickerIdx < pickerScroll) pickerScroll = pickerIdx;
    if (pickerIdx >= pickerScroll + viewH) pickerScroll = pickerIdx - viewH + 1;
    const slice = pickerItems.slice(pickerScroll, pickerScroll + viewH);
    const lines = slice.map((it, i) => {
        const real = pickerScroll + i;
        const mark = it.selected ? `{${T.ok}-fg}[✓]{/}` : `{${T.muted}-fg}[ ]{/}`;
        const row = `${real === pickerIdx ? "▸ " : "  "}${mark} ${esc(it.label)}`;
        return real === pickerIdx ? `{${T.accentBg}-bg}{${T.accentFg}-fg}${row}{/}` : row;
    });
    mainBox.setContent(lines.length ? lines.join("\n") : `{${T.muted}-fg}(no items available){/}`);
}

function filteredOrphans(): OrphanItem[] {
    return orphanFilter === "all" ? orphanItems : orphanItems.filter((o) => o.kind === orphanFilter);
}

function renderOrphans() {
    expandMainFull(`Unused Items Cleanup — filter: ${orphanFilter.toUpperCase()}`);
    const list = filteredOrphans();
    const viewH = Math.max(4, (Number(mainBox.height) || 24) - 5);
    if (orphanIdx >= list.length) orphanIdx = Math.max(0, list.length - 1);
    if (orphanIdx < orphanScroll) orphanScroll = orphanIdx;
    if (orphanIdx >= orphanScroll + viewH) orphanScroll = orphanIdx - viewH + 1;
    const header = `{${T.muted}-fg}Showing ${list.length} item(s)  │  Lessons: ${orphanItems.filter((x) => x.kind === "lesson").length}  Questions: ${orphanItems.filter((x) => x.kind === "question").length}  Ticked: ${orphanItems.filter((x) => x.selected).length}{/}`;
    const slice = list.slice(orphanScroll, orphanScroll + viewH);
    const rows = slice.map((o, i) => {
        const real = orphanScroll + i;
        const badge = o.kind === "lesson" ? `{${T.badgeBasic}-fg}[lesson]{/}` : `{${T.badgeMaths}-fg}[question]{/}`;
        const mark = o.selected ? `{${T.ok}-fg}[✓]{/}` : `{${T.muted}-fg}[ ]{/}`;
        const line = `${real === orphanIdx ? "▸ " : "  "}${mark} ${badge} {bold}${esc(o.id)}{/bold}  {${T.muted}-fg}${esc(o.title)} (${esc(o.note)}){/}`;
        return real === orphanIdx ? `{${T.accentBg}-bg}{${T.accentFg}-fg}${line}{/}` : line;
    });
    mainBox.setContent([header, "", ...(rows.length ? rows : [`{${T.ok}-fg}No unused items in this filter.{/}`])].join("\n"));
}

function renderValidator() {
    expandMainFull(`Validation Report (${valIssues.length} finding(s))`);
    const viewH = Math.max(4, (Number(mainBox.height) || 24) - 4);
    if (valIdx < valScroll) valScroll = valIdx;
    if (valIdx >= valScroll + viewH) valScroll = valIdx - viewH + 1;
    const slice = valIssues.slice(valScroll, valScroll + viewH);
    const rows = slice.map((it, i) => {
        const real = valScroll + i;
        const col = it.severity === "error" ? T.err : it.severity === "warn" ? T.warn : T.accent;
        const line = `${real === valIdx ? "▸ " : "  "}{${col}-fg}[${it.severity.toUpperCase()}]{/} {bold}${esc(it.scope)}{/bold}: ${esc(it.message)}`;
        return real === valIdx ? `{${T.accentBg}-bg}{${T.accentFg}-fg}${line}{/}` : line;
    });
    mainBox.setContent(rows.length ? rows.join("\n") : `{${T.ok}-fg}All checks passed — 0 issues.{/}`);
}

function renderJump() {
    expandMainFull("Global Fuzzy Jump (Ctrl+P)");
    const matches = getJumpMatches();
    const viewH = Math.max(4, (Number(mainBox.height) || 24) - 6);
    if (jumpIdx >= matches.length) jumpIdx = Math.max(0, matches.length - 1);
    if (jumpIdx < jumpScroll) jumpScroll = jumpIdx;
    if (jumpIdx >= jumpScroll + viewH) jumpScroll = jumpIdx - viewH + 1;
    const innerW = Math.max(20, (Number(mainBox.width) || 90) - 6);
    const res = renderSingleLine(jumpQuery, jumpQuery.length, 0, innerW - 2, true);
    const rows = matches.slice(jumpScroll, jumpScroll + viewH).map((m, i) => {
        const real = jumpScroll + i;
        const line = `${real === jumpIdx ? "▸ " : "  "}${esc(m.label)}  {${T.muted}-fg}${esc(m.detail)}{/}`;
        return real === jumpIdx ? `{${T.accentBg}-bg}{${T.accentFg}-fg}${line}{/}` : line;
    });
    mainBox.setContent([`Query: {${T.bg}-bg}${res.text}{/}`, "", ...(rows.length ? rows : [`{${T.muted}-fg}No matches.{/}`])].join("\n"));
}

function renderLog() {
    expandMainFull(`Activity Log (${activityLog.length} entries)`);
    const viewH = Math.max(4, (Number(mainBox.height) || 24) - 3);
    const lines = activityLog.length ? activityLog.map(esc) : ["No log entries yet."];
    const maxS = Math.max(0, lines.length - viewH);
    if (logScroll > maxS) logScroll = maxS;
    mainBox.setContent(lines.slice(logScroll, logScroll + viewH).join("\n"));
}

function renderDiff() {
    expandMainFull("Git Status & Diff");
    const viewH = Math.max(4, (Number(mainBox.height) || 24) - 3);
    const lines = diffText.split("\n").map(esc);
    const maxS = Math.max(0, lines.length - viewH);
    if (diffScroll > maxS) diffScroll = maxS;
    mainBox.setContent(lines.slice(diffScroll, diffScroll + viewH).join("\n"));
}

function renderHelp() {
    expandMainFull("Keyboard Reference");
    const helpLines = [
        "{bold}Navigation{/bold}",
        "  j / k / Up / Down       Move selection or scroll",
        "  gg / End / Home         Jump top / bottom",
        "  [ / ] / PgUp / PgDn     Scroll preview pane",
        "  l / Right / Enter       Open nested level (or edit leaf)",
        "  h / Left / Esc          Go back / clear filter",
        "  J / K                   Reorder item down / up",
        "  /                       Filter current list",
        "  Ctrl+P                  Global fuzzy jump across entire curriculum",
        "",
        "{bold}CRUD & Linking{/bold}",
        "  a                       Add item at current level & open editor",
        "  e                       Open full-page editor for selected item",
        "  o                       Link existing shared lesson (topics) or question (lessons)",
        "  v / c                   Open question editor focused on variables / constraints",
        "  d                       Unlink / delete (inline confirmation for shared files)",
        "  u                       Undo last edit, link, or delete",
        "  y / p                   Yank / duplicate question with unique IDs",
        "  r                       Reroll sampled variable preview",
        "",
        "{bold}AI (Strictly 1 Request Per Action){/bold}",
        "  A                       Create topic or fill lesson from pasted spec",
        "  B                       Bulk generate missing hints & explanations",
        "",
        "{bold}Maintenance & Sync{/bold}",
        "  S                       Recursively split legacy/inline files into 3-folder layout",
        "  F                       Recursively autoformat all JSON5 files (trailing commas)",
        "  X                       Cleanup unused lessons and questions",
        "  V                       Run full curriculum validation report",
        "  D                       Force database sync",
        "  G                       Commit, pull --rebase --autostash, and push",
        "  W                       Git status, recent commits & diff",
        "  L                       Activity, git, sync & AI log",
        "  T                       Cycle theme live",
        "  ,                       Settings editor",
        "  q                       Quit cleanly",
        "",
        "{bold}Full-Page Editor Controls{/bold}",
        "  Tab / Shift+Tab         Cycle fields (never inserts tab)",
        "  Arrow keys / Home / End Move cursor cleanly",
        "  Alt+1..9                Insert [[var]] at exact cursor position",
        "  Ctrl+G                  AI autofill (generates from ID if prompt empty)",
        "  Ctrl+S                  Save and stay",
        "  Ctrl+D / Ctrl+Enter     Save and exit (Ctrl+Enter depends on terminal support)",
        "  Ctrl+U / Ctrl+K / Ctrl+W Kill line start / end / previous word",
        "  Esc                     Exit (prompts if unsaved changes exist)",
    ];
    const viewH = Math.max(4, (Number(mainBox.height) || 24) - 3);
    const maxS = Math.max(0, helpLines.length - viewH);
    if (helpScroll > maxS) helpScroll = maxS;
    mainBox.setContent(helpLines.slice(helpScroll, helpScroll + viewH).join("\n"));
}

function renderAll() {
    renderHeader();
    if (viewMode === "browse") renderBrowse();
    else if (viewMode === "editor" || viewMode === "settings" || viewMode === "ai" || viewMode === "bulk") renderEditor();
    else if (viewMode === "prompt") renderPrompt();
    else if (viewMode === "picker") renderPicker();
    else if (viewMode === "orphans") renderOrphans();
    else if (viewMode === "validator") renderValidator();
    else if (viewMode === "jump") renderJump();
    else if (viewMode === "log") renderLog();
    else if (viewMode === "diff") renderDiff();
    else if (viewMode === "help") renderHelp();
    renderFooter();
    screen.render();
}

function makeField(partial: Partial<EditorField> & Pick<EditorField, "key" | "label" | "kind" | "value">): EditorField {
    return {
        cursor: partial.value.length,
        scrollX: 0,
        scrollY: 0,
        height: partial.kind === "multiline" ? 5 : 1,
        ...partial,
    };
}

function parseConstrainedText(text: string): { list: ConstrainedVar[]; err?: string } {
    const list: ConstrainedVar[] = [];
    for (const rawLine of text.split("\n")) {
        const line = rawLine.trim();
        if (!line) continue;
        const parts = line.split(":");
        if (parts.length < 3) return { list, err: `Invalid constrained var line "${line}" (expected name:min:max[:step[:excl1,excl2]])` };
        const name = parts[0].trim();
        const min = Number(parts[1].trim());
        const max = Number(parts[2].trim());
        const step = parts[3]?.trim() ? Number(parts[3].trim()) : 1;
        const exclude = parts[4]?.trim() ? parts[4].split(",").map((s) => Number(s.trim())).filter(Number.isFinite) : [];
        if (!name || !Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(step) || step <= 0) {
            return { list, err: `Invalid numbers in constrained var "${line}"` };
        }
        list.push({ name, type: "number", min, max, step, exclude });
    }
    return { list };
}

function parseDerivedText(text: string): { list: DerivedVar[]; err?: string } {
    const list: DerivedVar[] = [];
    for (const rawLine of text.split("\n")) {
        const line = rawLine.trim();
        if (!line) continue;
        const eq = line.indexOf("=");
        if (eq <= 0) return { list, err: `Invalid derived var line "${line}" (expected name=expression)` };
        list.push({ name: line.slice(0, eq).trim(), type: "maths", expression: line.slice(eq + 1).trim() });
    }
    return { list };
}

function parseMappingText(text: string): Record<string, string> {
    const map: Record<string, string> = {};
    for (const rawLine of text.split("\n")) {
        const line = rawLine.trim();
        if (!line) continue;
        const eq = line.indexOf("=");
        if (eq <= 0) continue;
        map[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
    }
    return map;
}

let activeParentForVars: Question | undefined;

function getLiveVarNames(): string[] {
    const names: string[] = [];
    const push = (n: string) => {
        if (n && !names.includes(n)) names.push(n);
    };
    activeParentForVars?.constrained.forEach((v) => push(v.name));
    activeParentForVars?.derived.forEach((v) => push(v.name));
    const cField = editorFields.find((f) => f.key === "constrained");
    if (cField) {
        cField.value.split("\n").forEach((l) => {
            const name = l.split(":")[0]?.trim();
            if (name) push(name);
        });
    }
    const dField = editorFields.find((f) => f.key === "derived");
    if (dField) {
        dField.value.split("\n").forEach((l) => {
            const eq = l.indexOf("=");
            if (eq > 0) push(l.slice(0, eq).trim());
        });
    }
    return names;
}

function openEditor(
    mode: ViewMode,
    title: string,
    fields: EditorField[],
    saveFn: () => string | null,
    opts: {
        focusKey?: string;
        preview?: () => string[];
        parentVars?: Question;
        hint?: string;
        onClose?: () => void;
        onAiAutofill?: () => void;
    } = {},
) {
    viewMode = mode;
    editorTitle = title;
    editorFields = fields;
    editorScroll = 0;
    editorDirty = false;
    editorSaveFn = saveFn;
    editorLivePreviewFn = opts.preview ?? null;
    editorHint = opts.hint ?? "";
    editorConfirmLeave = false;
    activeParentForVars = opts.parentVars;
    editorReturnFn = opts.onClose ?? null;
    editorAiAutofillFn = opts.onAiAutofill ?? null;
    const fk = opts.focusKey ? fields.findIndex((f) => f.key === opts.focusKey) : 0;
    editorFocus = fk >= 0 ? fk : 0;
    renderAll();
}

function askShortInput(title: string, label: string, initial: string): Promise<string | null> {
    promptReturnView = viewMode;
    promptTitle = title;
    promptField = makeField({ key: "input", label, kind: "text", value: initial });
    viewMode = "prompt";
    renderAll();
    return new Promise((resolveFn) => {
        promptResolve = resolveFn;
    });
}

function closePrompt(value: string | null) {
    const fn = promptResolve;
    promptResolve = null;
    promptField = null;
    viewMode = promptReturnView;
    renderAll();
    if (fn) fn(value);
}

function renameLessonId(oldId: string, newId: string) {
    const l = lessons.get(oldId);
    if (!l) return;
    const oldFile = join(LESSONS_DIR, `${oldId}.json5`);
    const snapshotTopics = new Map<string, string[]>();
    const snapshotLessons = new Map<string, string[]>();
    lessons.delete(oldId);
    l.id = newId;
    lessons.set(newId, l);
    if (existsSync(oldFile)) rmSync(oldFile, { force: true });
    saveLessonFile(l);
    for (const c of courses) {
        for (const t of c.topics) {
            if (t.lessons.includes(oldId)) {
                snapshotTopics.set(t.filePath, [...t.lessons]);
                t.lessons = t.lessons.map((id) => (id === oldId ? newId : id));
                saveTopicFile(t);
            }
        }
    }
    for (const other of lessons.values()) {
        if (other.prerequisites.includes(oldId)) {
            snapshotLessons.set(other.id, [...other.prerequisites]);
            other.prerequisites = other.prerequisites.map((id) => (id === oldId ? newId : id));
            saveLessonFile(other);
        }
    }
    pushLog(`Renamed lesson ${oldId} -> ${newId} (updated ${snapshotTopics.size} topic(s), ${snapshotLessons.size} prereq(s))`);
}

function renameQuestionId(oldId: string, newId: string) {
    const q = questions.get(oldId);
    if (!q) return;
    const oldFile = join(QUESTIONS_DIR, `${oldId}.json5`);
    questions.delete(oldId);
    q.id = newId;
    questions.set(newId, q);
    if (existsSync(oldFile)) rmSync(oldFile, { force: true });
    saveQuestionFile(q);
    let refs = 0;
    for (const l of lessons.values()) {
        if (l.questions.includes(oldId)) {
            l.questions = l.questions.map((id) => (id === oldId ? newId : id));
            saveLessonFile(l);
            refs++;
        }
    }
    for (const other of questions.values()) {
        if (!other.parts) continue;
        let touched = false;
        other.parts = other.parts.map((p) => {
            if (p === oldId) {
                touched = true;
                return newId;
            }
            if (p && typeof p === "object" && p.question === oldId) {
                touched = true;
                return { ...p, question: newId };
            }
            return p;
        });
        if (touched) {
            saveQuestionFile(other);
            refs++;
        }
    }
    pushLog(`Renamed question ${oldId} -> ${newId} (updated ${refs} reference(s))`);
}

function openCourseEditor(c: Course) {
    const fields: EditorField[] = [
        makeField({ key: "id", label: "Course ID", kind: "text", value: c.id, help: "folder name" }),
        makeField({ key: "title", label: "Title", kind: "text", value: c.title }),
        makeField({ key: "level", label: "Level", kind: "text", value: c.level }),
        makeField({ key: "exam_board", label: "Exam board", kind: "text", value: c.exam_board }),
        makeField({ key: "grade_scale", label: "Grade scale", kind: "text", value: c.grade_scale }),
        makeField({ key: "save", label: "Action", kind: "action", value: "Save Course", onAction: () => triggerEditorSave(true) }),
    ];
    openEditor("editor", `Edit Course: ${c.id}`, fields, () => {
        const title = fields[1].value.trim();
        const newId = slug(fields[0].value.trim() || title);
        if (!title) return "Title cannot be empty";
        const prev = { id: c.id, title: c.title, level: c.level, exam_board: c.exam_board, grade_scale: c.grade_scale };
        undoStack.push({
            label: `revert course ${prev.id}`,
            apply: () => {
                Object.assign(c, prev);
                saveCourseIndex(c);
            },
        });
        c.id = newId;
        c.title = title;
        c.level = fields[2].value.trim();
        c.exam_board = fields[3].value.trim();
        c.grade_scale = fields[4].value.trim();
        saveCourseIndex(c);
        saveRootIndex(courses);
        queuePipeline("edit", c.id, `course ${c.id}`);
        return null;
    });
}

function openTopicEditor(c: Course, t: Topic) {
    const fields: EditorField[] = [
        makeField({ key: "topic_id", label: "Topic ID", kind: "text", value: t.topic_id }),
        makeField({ key: "title", label: "Title", kind: "text", value: t.title }),
        makeField({ key: "lessons", label: "Linked lesson IDs (one per line)", kind: "multiline", height: 8, value: t.lessons.join("\n"), help: "order preserved" }),
        makeField({ key: "save", label: "Action", kind: "action", value: "Save Topic", onAction: () => triggerEditorSave(true) }),
    ];
    openEditor("editor", `Edit Topic: ${t.topic_id}`, fields, () => {
        const newId = slug(fields[0].value.trim() || t.topic_id);
        const title = fields[1].value.trim();
        if (!title) return "Topic title cannot be empty";
        const oldPath = t.filePath;
        const prev = { topic_id: t.topic_id, title: t.title, lessons: [...t.lessons], filePath: t.filePath };
        undoStack.push({
            label: `revert topic ${prev.topic_id}`,
            apply: () => {
                if (t.filePath !== prev.filePath && existsSync(t.filePath)) rmSync(t.filePath, { force: true });
                Object.assign(t, prev);
                saveTopicFile(t);
                saveCourseIndex(c);
            },
        });
        t.topic_id = newId;
        t.title = title;
        t.lessons = fields[2].value.split("\n").map((s) => s.trim()).filter(Boolean);
        const newPath = join(dirname(oldPath), `${newId}.json5`);
        if (newPath !== oldPath) {
            if (existsSync(oldPath)) rmSync(oldPath, { force: true });
            t.filePath = newPath;
        }
        saveTopicFile(t);
        saveCourseIndex(c);
        queuePipeline("edit", c.id, `topic ${t.topic_id}`);
        return null;
    });
}

function openLessonEditor(l: Lesson) {
    const fields: EditorField[] = [
        makeField({ key: "id", label: "Lesson ID", kind: "text", value: l.id, help: "renaming updates all links & prereqs" }),
        makeField({ key: "title", label: "Title", kind: "text", value: l.title }),
        makeField({ key: "prerequisites", label: "Prerequisites (comma separated)", kind: "text", value: l.prerequisites.join(", ") }),
        makeField({ key: "read_content", label: "Read content (markdown / LaTeX)", kind: "multiline", height: 10, value: l.read_content }),
        makeField({ key: "questions", label: "Linked question IDs (one per line)", kind: "multiline", height: 6, value: l.questions.join("\n") }),
        makeField({ key: "pick_prereq", label: "Helper", kind: "action", value: "Pick Prerequisites From List", onAction: () => openPrereqPicker(l, fields[2]) }),
        makeField({ key: "save", label: "Action", kind: "action", value: "Save Lesson", onAction: () => triggerEditorSave(true) }),
    ];
    openEditor("editor", `Edit Lesson: ${l.id}`, fields, () => {
        const oldId = l.id;
        const newId = slug(fields[0].value.trim() || oldId);
        if (newId !== oldId && lessons.has(newId)) return `Lesson ID "${newId}" already exists`;
        const title = fields[1].value.trim();
        if (!title) return "Title cannot be empty";
        const prev = clone(l);
        undoStack.push({
            label: `revert lesson ${oldId}`,
            apply: () => {
                if (l.id !== oldId) renameLessonId(l.id, oldId);
                Object.assign(lessons.get(oldId)!, prev);
                saveLessonFile(lessons.get(oldId)!);
            },
        });
        l.title = title;
        l.prerequisites = fields[2].value.split(",").map((s) => s.trim()).filter((s) => s && s !== newId);
        l.read_content = fields[3].value;
        l.questions = fields[4].value.split("\n").map((s) => s.trim()).filter(Boolean);
        if (newId !== oldId) renameLessonId(oldId, newId);
        else saveLessonFile(l);
        queuePipeline("edit", curCourse()?.id ?? "lessons", `lesson ${l.id}`);
        return null;
    });
}

function openQuestionEditor(
    q: Question,
    opts: { focusKey?: string; parent?: Question; partIdx?: number; mapping?: Record<string, string>; onClose?: () => void } = {},
) {
    const isPart = opts.parent !== undefined && opts.partIdx !== undefined;
    const values = new Map<string, string>();
    const ansInit =
        q.type === "cloze"
            ? ((q.answers as string[][] | undefined) ?? []).map((b) => b.join(" | ")).join("\n")
            : ((q.answers as string[] | undefined) ?? []).join(" | ");

    values.set("id", q.id);
    values.set("type", q.type);
    values.set("marking_type", q.marking_type ?? "");
    values.set("marks", String(q.marks));
    values.set("prompt", q.prompt);
    values.set("constrained", q.constrained.map((v) => `${v.name}:${v.min}:${v.max}:${v.step ?? 1}:${v.exclude.join(",")}`).join("\n"));
    values.set("derived", q.derived.map((v) => `${v.name}=${v.expression}`).join("\n"));
    values.set("constraints", q.constraints.join("\n"));
    values.set("answers", ansInit);
    values.set("hint", q.hint);
    values.set("explanation", q.explanation);
    values.set("variable_mapping", Object.entries(opts.mapping ?? {}).map(([k, v]) => `${k}=${v}`).join("\n"));

    const snapshotValues = () => {
        for (const f of editorFields) {
            if (f.kind !== "action") values.set(f.key, f.value);
        }
    };

    const getVal = (k: string) => {
        const live = editorFields.find((f) => f.key === k);
        return live ? live.value : (values.get(k) ?? "");
    };

    const saveCurrent = (): string | null => {
        snapshotValues();
        const type = getVal("type") as QuestionType;
        const showVars = !isPart && (type === "maths" || type === "multimaths");
        const cParsed = showVars ? parseConstrainedText(getVal("constrained")) : { list: [] as ConstrainedVar[] };
        if (cParsed.err) return cParsed.err;
        const dParsed = showVars ? parseDerivedText(getVal("derived")) : { list: [] as DerivedVar[] };
        if (dParsed.err) return dParsed.err;

        const oldId = q.id;
        const newId = slug(getVal("id").trim() || oldId);
        if (!isPart && newId !== oldId && questions.has(newId)) return `Question ID "${newId}" already exists`;
        const marks = Math.max(1, Math.round(Number(getVal("marks")) || 1));
        const rawAns = normaliseLatex(getVal("answers"));
        const isMulti = type === "multimaths" || type === "multistep";
        const parsedAns =
            type === "cloze"
                ? rawAns.split("\n").filter((l) => l.trim()).map((l) => l.split("|").map((s) => s.trim()).filter(Boolean))
                : rawAns.split("|").map((s) => s.trim()).filter(Boolean);

        const updated: Question = {
            id: newId,
            type,
            marking_type: type === "maths" || type === "multimaths" ? (getVal("marking_type") || undefined) : undefined,
            marks,
            prompt: normaliseLatex(getVal("prompt")),
            constrained: cParsed.list,
            derived: dParsed.list,
            constraints: showVars ? getVal("constraints").split("\n").map((s) => s.trim()).filter(Boolean) : [],
            hint: normaliseLatex(getVal("hint")),
            explanation: normaliseLatex(getVal("explanation")),
            ...(isMulti ? { parts: q.parts ?? [] } : { answers: parsedAns }),
        };

        if (isPart) {
            const parent = opts.parent!;
            const prevParent = clone(parent);
            undoStack.push({
                label: `revert part ${oldId}`,
                apply: () => {
                    Object.assign(parent, prevParent);
                    saveQuestionFile(parent);
                },
            });
            const mapping = parseMappingText(getVal("variable_mapping"));
            setPartEntry(parent, opts.partIdx!, updated, mapping);
            saveQuestionFile(parent);
            queuePipeline("edit", parent.id, `part ${updated.id}`);
            return null;
        }

        const prevQ = clone(q);
        undoStack.push({
            label: `revert question ${oldId}`,
            apply: () => {
                if (q.id !== oldId) renameQuestionId(q.id, oldId);
                Object.assign(questions.get(oldId)!, prevQ);
                saveQuestionFile(questions.get(oldId)!);
            },
        });
        Object.assign(q, updated);
        if (newId !== oldId) renameQuestionId(oldId, newId);
        else saveQuestionFile(q);
        queuePipeline("edit", curLesson()?.id ?? "questions", `question ${q.id}`);
        return null;
    };

    const buildFields = (): EditorField[] => {
        const type = (values.get("type") ?? q.type) as QuestionType;
        const isMulti = type === "multimaths" || type === "multistep";
        const showVars = !isPart && (type === "maths" || type === "multimaths");
        const list: EditorField[] = [
            makeField({ key: "id", label: isPart ? "Part ID" : "Question ID", kind: "text", value: values.get("id") ?? q.id, help: isPart ? "unique within parent" : "renaming updates all links" }),
            makeField({ key: "type", label: "Type", kind: "enum", value: type, options: QUESTION_TYPES, help: "Left/Right/Space rebuilds fields" }),
        ];
        if (type === "maths" || type === "multimaths") {
            list.push(makeField({ key: "marking_type", label: "Marking type", kind: "enum", value: values.get("marking_type") ?? "", options: MARKING_TYPES, help: "Left/Right/Space" }));
        }
        list.push(
            makeField({ key: "marks", label: "Marks", kind: "number", value: values.get("marks") ?? "1" }),
            makeField({ key: "prompt", label: "Prompt", kind: "multiline", height: 5, value: values.get("prompt") ?? "", allowVars: showVars || isPart }),
        );
        if (showVars) {
            list.push(
                makeField({ key: "constrained", label: "Constrained vars (name:min:max:step:excl1,excl2)", kind: "multiline", height: 5, value: values.get("constrained") ?? "" }),
                makeField({ key: "derived", label: "Derived vars (name=expression)", kind: "multiline", height: 5, value: values.get("derived") ?? "", allowVars: true }),
                makeField({ key: "constraints", label: "Constraints (one expression per line)", kind: "multiline", height: 3, value: values.get("constraints") ?? "", allowVars: true }),
            );
        }
        if (!isMulti) {
            list.push(
                makeField({
                    key: "answers",
                    label: type === "cloze" ? "Answers (one blank per line, alternatives | separated)" : "Answers (| separated)",
                    kind: "multiline",
                    height: 3,
                    value: values.get("answers") ?? "",
                    allowVars: showVars || isPart,
                }),
            );
        }
        list.push(
            makeField({ key: "hint", label: "Hint (recall cue, never give answer)", kind: "multiline", height: 4, value: values.get("hint") ?? "", allowVars: showVars || isPart }),
            makeField({ key: "explanation", label: "Explanation (full step-by-step)", kind: "multiline", height: 6, value: values.get("explanation") ?? "", allowVars: showVars || isPart }),
        );
        if (isPart) {
            list.push(
                makeField({
                    key: "variable_mapping",
                    label: "variable_mapping (target=source per line)",
                    kind: "multiline",
                    height: 3,
                    value: values.get("variable_mapping") ?? "",
                }),
            );
        }
        if (isMulti) {
            const entries = getPartEntries(q, questions);
            entries.forEach((pe, pi) => {
                list.push(
                    makeField({
                        key: `part_${pi}`,
                        label: `Step ${pi + 1}`,
                        kind: "action",
                        value: `Edit [${pe.question.type}] ${pe.question.id}`,
                        onAction: () => {
                            const err = saveCurrent();
                            if (err) {
                                setStatus(`Fix error before opening step: ${err}`);
                                return;
                            }
                            openQuestionEditor(pe.question, {
                                parent: q,
                                partIdx: pi,
                                mapping: pe.variable_mapping,
                                onClose: () => openQuestionEditor(q, { focusKey: `part_${pi}`, parent: opts.parent, partIdx: opts.partIdx, mapping: opts.mapping, onClose: opts.onClose }),
                            });
                        },
                    }),
                );
            });
            list.push(
                makeField({
                    key: "add_part",
                    label: "Steps",
                    kind: "action",
                    value: `+ Add Step (${entries.length} currently)`,
                    onAction: () => {
                        const err = saveCurrent();
                        if (err) {
                            setStatus(`Fix error before adding step: ${err}`);
                            return;
                        }
                        if (!q.parts) q.parts = [];
                        const newIdx = q.parts.length;
                        const pid = `${q.id}-part-${newIdx + 1}`;
                        const partQ = normaliseQ({ id: pid, type: "maths", marking_type: "cas", marks: 1 }, pid);
                        q.parts.push(cleanQ(partQ));
                        saveQuestionFile(q);
                        queuePipeline("create", q.id, `part ${pid}`);
                        openQuestionEditor(partQ, {
                            parent: q,
                            partIdx: newIdx,
                            onClose: () => openQuestionEditor(q, { focusKey: `part_${newIdx}`, parent: opts.parent, partIdx: opts.partIdx, mapping: opts.mapping, onClose: opts.onClose }),
                        });
                    },
                }),
            );
        }
        list.push(
            makeField({
                key: "ai_autofill",
                label: "AI (Ctrl+G)",
                kind: "action",
                value: "Autofill Vars, Answers, Hint, Explanation & Parts",
                onAction: () => void executeAutofillQuestion(editorFields, q, opts.parent, isPart),
            }),
            makeField({
                key: "save",
                label: "Action",
                kind: "action",
                value: isPart ? "Save & Back to Parent" : "Save",
                onAction: () => triggerEditorSave(true),
            }),
        );
        return list;
    };

    const previewFn = () => {
        const type = getVal("type") as QuestionType;
        const showVars = !isPart && (type === "maths" || type === "multimaths");
        const cParsed = showVars ? parseConstrainedText(getVal("constrained")) : { list: [] as ConstrainedVar[] };
        const dParsed = showVars ? parseDerivedText(getVal("derived")) : { list: [] as DerivedVar[] };
        if (cParsed.err || dParsed.err) return [`{${T.err}-fg}Fix variable syntax above to preview sample values.{/}`];
        const draft: Question = {
            id: getVal("id").trim() || q.id,
            type,
            marking_type: getVal("marking_type") || undefined,
            marks: Math.max(1, Number(getVal("marks")) || 1),
            prompt: normaliseLatex(getVal("prompt")),
            constrained: cParsed.list,
            derived: dParsed.list,
            constraints: showVars ? getVal("constraints").split("\n").map((s) => s.trim()).filter(Boolean) : [],
            hint: normaliseLatex(getVal("hint")),
            explanation: normaliseLatex(getVal("explanation")),
            answers:
                type === "cloze"
                    ? getVal("answers").split("\n").filter((l) => l.trim()).map((l) => l.split("|").map((s) => s.trim()).filter(Boolean))
                    : getVal("answers").split("|").map((s) => s.trim()).filter(Boolean),
            parts: q.parts,
        };
        const mapping = isPart ? parseMappingText(getVal("variable_mapping")) : undefined;
        const s = sampleVariables(draft, opts.parent, mapping);
        const lint = lintQuestion(draft, draft.id, opts.parent, mapping);
        const boxW = Math.max(24, (Number(mainBox.width) || 90) - 10);
        const bar = "─".repeat(boxW);
        const promptLines = wrapText(interpolate(draft.prompt, s.env), boxW - 2);
        const out = [
            `{${T.accent}-fg}┌─ Live sample (${s.constraintOk ? "ok" : "CONSTRAINT FAIL"}) ${"─".repeat(Math.max(1, boxW - 28))}┐{/}`,
            ...promptLines.map((ln) => `{${T.accent}-fg}│{/} ${esc(ln)}${" ".repeat(Math.max(0, boxW - 2 - ln.length))} {${T.accent}-fg}│{/}`),
            `{${T.accent}-fg}└${bar}┘{/}`,
        ];
        if (draft.derived.length) {
            const dText = draft.derived.map((d) => `${d.name}=${s.env[d.name] ?? "?"}`).join("   ");
            wrapText(dText, boxW).forEach((ln) => out.push(`{${T.muted}-fg}Derived:{/} ${esc(ln)}`));
        }
        if (draft.hint) {
            wrapText(interpolate(draft.hint, s.env), boxW).forEach((ln) => out.push(`{${T.muted}-fg}Hint:{/} ${esc(ln)}`));
        }
        if (draft.explanation) {
            wrapText(interpolate(draft.explanation, s.env), boxW).forEach((ln) => out.push(`{${T.muted}-fg}Exp:{/} ${esc(ln)}`));
        }
        if (type !== "multimaths" && type !== "multistep") {
            const ansList = Array.isArray(draft.answers)
                ? type === "cloze"
                    ? (draft.answers as string[][]).map((b, i) => `[${i + 1}] ${b.map((a) => interpolate(a, s.env)).join("/")}`).join("  ")
                    : (draft.answers as string[]).map((a) => interpolate(a, s.env)).join(" | ")
                : "";
            if (ansList) out.push(`{${T.ok}-fg}Ans:{/} ${esc(ansList)}`);
        }
        const errs = lint.filter((x) => x.severity === "error");
        if (errs.length) {
            errs.slice(0, 4).forEach((x) => out.push(`{${T.err}-fg}✕ ${esc(x.message)}{/}`));
        }
        return out;
    };

    const rebuild = (keepKey: string) => {
        snapshotValues();
        editorFields = buildFields();
        const ni = editorFields.findIndex((f) => f.key === keepKey);
        editorFocus = ni >= 0 ? ni : 0;
        editorDirty = true;
        renderAll();
    };

    openEditor(
        "editor",
        isPart ? `Edit Part: ${opts.parent!.id} › ${q.id}` : `Edit Question: ${q.id}`,
        buildFields(),
        saveCurrent,
        {
            focusKey: opts.focusKey,
            preview: previewFn,
            parentVars: opts.parent,
            hint: `{${T.accent}-fg}Tab/S-Tab{/} field  {${T.accent}-fg}Ctrl+G{/} AI autofill  {${T.accent}-fg}Ctrl+S{/} save  {${T.accent}-fg}Ctrl+D{/} save & back  {${T.accent}-fg}Esc{/} back`,
            onClose: opts.onClose,
            onAiAutofill: () => void executeAutofillQuestion(editorFields, q, opts.parent, isPart),
        },
    );

    (openQuestionEditor as any)._rebuild = rebuild;
}

function truncateSingle(s: string, max: number): string {
    return trunc(s.replace(/\s+/g, " "), max);
}

function openSettingsEditor() {
    const fields: EditorField[] = [
        makeField({ key: "theme", label: "Theme", kind: "enum", value: settings.theme, options: Object.keys(THEMES) }),
        makeField({ key: "autoSync", label: "Auto DB sync on save", kind: "bool", value: String(settings.autoSync) }),
        makeField({ key: "autoGit", label: "Auto git commit on save", kind: "bool", value: String(settings.autoGit) }),
        makeField({ key: "autoPush", label: "Auto git pull & push", kind: "bool", value: String(settings.autoPush) }),
        makeField({ key: "noPrune", label: "Pass --no-prune to sync script", kind: "bool", value: String(settings.noPrune) }),
        makeField({ key: "confirmDelete", label: "Confirm deletions", kind: "bool", value: String(settings.confirmDelete) }),
        makeField({ key: "debounceMs", label: "Pipeline debounce (ms)", kind: "number", value: String(settings.debounceMs) }),
        makeField({ key: "syncScript", label: "Sync script path", kind: "text", value: settings.syncScript }),
        makeField({ key: "defaultQuestionType", label: "Default question type", kind: "enum", value: settings.defaultQuestionType, options: QUESTION_TYPES }),
        makeField({ key: "defaultMarks", label: "Default marks", kind: "number", value: String(settings.defaultMarks) }),
        makeField({ key: "defaultVarMin", label: "Default var min", kind: "number", value: String(settings.defaultVarMin) }),
        makeField({ key: "defaultVarMax", label: "Default var max", kind: "number", value: String(settings.defaultVarMax) }),
        makeField({ key: "defaultVarStep", label: "Default var step", kind: "number", value: String(settings.defaultVarStep) }),
        makeField({ key: "aiProvider", label: "AI provider", kind: "enum", value: settings.aiProvider, options: ["gemini", "openai"] }),
        makeField({ key: "aiModel", label: "AI model", kind: "text", value: settings.aiModel }),
        makeField({ key: "aiBaseUrl", label: "OpenAI-compatible base URL", kind: "text", value: settings.aiBaseUrl }),
        makeField({ key: "aiMaxTokens", label: "AI max output tokens", kind: "number", value: String(settings.aiMaxTokens) }),
        makeField({ key: "aiTimeoutMs", label: "AI request timeout (ms)", kind: "number", value: String(settings.aiTimeoutMs) }),
        makeField({ key: "aiThinkingBudget", label: "Gemini thinkingBudget (-1 = omit, 0 = off)", kind: "number", value: String(settings.aiThinkingBudget) }),
        makeField({ key: "aiTemperature", label: "AI temperature", kind: "number", value: String(settings.aiTemperature) }),
        makeField({ key: "save", label: "Action", kind: "action", value: "Save Settings", onAction: () => triggerEditorSave(true) }),
    ];
    openEditor("settings", "Settings (.editor-settings.json5)", fields, () => {
        const get = (k: string) => fields.find((f) => f.key === k)!.value;
        settings.theme = (get("theme") in THEMES ? get("theme") : "ocean") as ThemeName;
        settings.autoSync = get("autoSync") === "true";
        settings.autoGit = get("autoGit") === "true";
        settings.autoPush = get("autoPush") === "true";
        settings.noPrune = get("noPrune") === "true";
        settings.confirmDelete = get("confirmDelete") === "true";
        settings.debounceMs = Math.max(200, Number(get("debounceMs")) || 1400);
        settings.syncScript = get("syncScript").trim();
        settings.defaultQuestionType = get("defaultQuestionType") as QuestionType;
        settings.defaultMarks = Math.max(1, Number(get("defaultMarks")) || 1);
        settings.defaultVarMin = Number(get("defaultVarMin")) || -5;
        settings.defaultVarMax = Number(get("defaultVarMax")) || 5;
        settings.defaultVarStep = Math.max(0.01, Number(get("defaultVarStep")) || 1);
        settings.aiProvider = get("aiProvider") === "openai" ? "openai" : "gemini";
        settings.aiModel = get("aiModel").trim() || "gemini-2.5-flash";
        settings.aiBaseUrl = get("aiBaseUrl").trim() || "https://api.openai.com/v1";
        settings.aiMaxTokens = Math.max(1024, Number(get("aiMaxTokens")) || 32768);
        settings.aiTimeoutMs = Math.max(10000, Number(get("aiTimeoutMs")) || 180000);
        settings.aiThinkingBudget = Number.isFinite(Number(get("aiThinkingBudget"))) ? Number(get("aiThinkingBudget")) : -1;
        settings.aiTemperature = Math.max(0, Math.min(2, Number(get("aiTemperature")) || 0.3));
        saveSettings(settings);
        applyTheme();
        return null;
    });
}

function openAiView() {
    if (!curCourse()) {
        setStatus("Open a course first before pressing A");
        return;
    }
    const targetLesson = level === "lessons" || level === "questions" || level === "parts" ? curLesson() : undefined;
    const defaultMode = targetLesson ? "lesson" : "topic";
    const fields: EditorField[] = [
        makeField({ key: "mode", label: "Target mode", kind: "enum", value: defaultMode, options: targetLesson ? ["lesson", "topic"] : ["topic"] }),
        makeField({ key: "spec", label: "Paste full specification (1 single HTTP request)", kind: "multiline", height: 14, value: "" }),
        makeField({ key: "run", label: "Action", kind: "action", value: "Generate Now (1 Request)", onAction: () => void executeAiGenerate(fields) }),
    ];
    openEditor("ai", `AI Generate — ${curCourse()!.title} (${settings.aiProvider}:${settings.aiModel})`, fields, () => {
        void executeAiGenerate(fields);
        return null;
    }, { focusKey: "spec", hint: "Tab move  Enter newline in spec  Ctrl+S generate (1 request)  Esc cancel" });
}

function startAiTimer(label: string) {
    aiBusy = true;
    aiStartMs = Date.now();
    setStatus(`${label} (1 request)...`);
    if (aiTicker) clearInterval(aiTicker);
    aiTicker = setInterval(() => {
        renderHeader();
        screen.render();
    }, 200);
}

function stopAiTimer() {
    aiBusy = false;
    if (aiTicker) {
        clearInterval(aiTicker);
        aiTicker = null;
    }
    renderHeader();
}

async function executeAiGenerate(fields: EditorField[]) {
    if (aiBusy) return;
    const course = curCourse();
    if (!course) return;
    const mode = fields[0].value as "topic" | "lesson";
    const spec = fields[1].value.trim();
    if (!spec) {
        setStatus("Paste a specification first");
        return;
    }
    const targetLesson = mode === "lesson" ? curLesson() : undefined;
    if (mode === "lesson" && !targetLesson) {
        setStatus("No lesson selected");
        return;
    }
    viewMode = "browse";
    renderAll();
    startAiTimer(mode === "lesson" ? `AI filling ${targetLesson!.id}` : `AI building topic in ${course.id}`);
    pushLog(`AI request started (${settings.aiProvider}:${settings.aiModel}, mode=${mode})`);
    try {
        const sys = buildTopicOrLessonPrompt(course, mode, targetLesson);
        const { text, usage, finishReason } = await callAiOnce(sys, spec);
        mkdirSync(REPO_ROOT, { recursive: true });
        writeFileSync(AI_RAW_PATH, text, "utf-8");
        pushLog(`AI completed: ${usage}, finish=${finishReason}, chars=${text.length}`);
        if (finishReason === "MAX_TOKENS" || finishReason === "length") {
            throw new Error(`Output truncated (${finishReason}). Raise aiMaxTokens or narrow spec. Raw saved to .ai-last-raw.txt`);
        }
        let parsed: any;
        try {
            parsed = extractJson(text);
        } catch (parseErr: any) {
            throw new Error(`JSON parse failed (${parseErr.message}). Raw saved to .ai-last-raw.txt`);
        }

        if (mode === "lesson" && targetLesson) {
            const rawQs = Array.isArray(parsed?.questions) ? parsed.questions : Array.isArray(parsed) ? parsed : [];
            if (!rawQs.length) throw new Error("Response contained 0 questions. Raw saved to .ai-last-raw.txt");
            let added = 0;
            for (let i = 0; i < rawQs.length; i++) {
                const rq = rawQs[i];
                const qid = slug(rq?.id ?? `${targetLesson.id}-q${targetLesson.questions.length + 1}`);
                const nq = normaliseQ({ ...rq, id: qid }, qid);
                questions.set(nq.id, nq);
                saveQuestionFile(nq);
                if (!targetLesson.questions.includes(nq.id)) {
                    targetLesson.questions.push(nq.id);
                    added++;
                }
            }
            saveLessonFile(targetLesson);
            queuePipeline("ai", targetLesson.id, `add ${added} question(s)`);
            renderAll();
            setStatus(`AI created ${added} question(s) in ${targetLesson.id} (${usage})`);
            return;
        }

        const rawLessons = Array.isArray(parsed?.lessons) ? parsed.lessons : [];
        if (!rawLessons.length) throw new Error("Response contained 0 lessons. Raw saved to .ai-last-raw.txt");
        const activeTopic = level === "lessons" || level === "topics" ? curTopic() : undefined;
        const topicId = activeTopic ? activeTopic.topic_id : slug(parsed?.topic_id ?? parsed?.title ?? "ai-topic");
        const topicTitle = activeTopic ? activeTopic.title : String(parsed?.title ?? humanise(topicId));
        const lessonIds: string[] = [];
        let qTotal = 0;
        for (let li = 0; li < rawLessons.length; li++) {
            const rl = rawLessons[li];
            const lid = slug(rl?.id ?? rl?.title ?? `${topicId}-lesson-${li + 1}`);
            const qIds: string[] = [];
            for (let qi = 0; qi < (Array.isArray(rl?.questions) ? rl.questions.length : 0); qi++) {
                const rq = rl.questions[qi];
                const qid = slug(rq?.id ?? `${lid}-q${qi + 1}`);
                const nq = normaliseQ({ ...rq, id: qid }, qid);
                questions.set(nq.id, nq);
                saveQuestionFile(nq);
                qIds.push(nq.id);
                qTotal++;
            }
            const lObj: Lesson = {
                id: lid,
                title: String(rl?.title ?? humanise(lid)),
                read_content: String(rl?.read_content ?? ""),
                prerequisites: Array.isArray(rl?.prerequisites) ? rl.prerequisites.map(String) : [],
                questions: qIds,
            };
            lessons.set(lid, lObj);
            saveLessonFile(lObj);
            lessonIds.push(lid);
        }
        const tObj: Topic = activeTopic
            ? {
                  ...activeTopic,
                  lessons: [...activeTopic.lessons, ...lessonIds.filter((id) => !activeTopic.lessons.includes(id))],
              }
            : {
                  topic_id: topicId,
                  title: topicTitle,
                  lessons: lessonIds,
                  filePath: join(course.dirPath, "topics", `${topicId}.json5`),
              };
        saveTopicFile(tObj);
        const ex = course.topics.findIndex((t) => t.topic_id === topicId);
        if (ex >= 0) course.topics[ex] = tObj;
        else course.topics.push(tObj);
        saveCourseIndex(course);
        queuePipeline("ai", course.id, `topic ${topicId} (${lessonIds.length}l, ${qTotal}q)`);
        renderAll();
        setStatus(`AI created topic ${topicId}: ${lessonIds.length}l, ${qTotal}q (${usage})`);
    } catch (e: any) {
        pushLog(`AI ERROR: ${e.message}`);
        setStatus(`AI failed: ${trunc(e.message, 85)} (press L)`);
    } finally {
        stopAiTimer();
    }
}

function openImportJsonView() {
    if (!curCourse()) {
        setStatus("Open a course first before pressing I");
        return;
    }
    const targetLesson = level === "lessons" || level === "questions" || level === "parts" ? curLesson() : undefined;
    const fields: EditorField[] = [
        makeField({
            key: "json",
            label: targetLesson
                ? `Paste JSON/JSON5 (topic or questions for ${targetLesson.id})`
                : "Paste JSON/JSON5 (topic object with lessons[])",
            kind: "multiline",
            height: 16,
            value: "",
        }),
        makeField({
            key: "import",
            label: "Action",
            kind: "action",
            value: "Import Now",
            onAction: () => triggerEditorSave(true),
        }),
    ];
    openEditor(
        "editor",
        `Import JSON — ${curCourse()!.title}`,
        fields,
        () => executeImportJson(fields[0].value),
        { focusKey: "json", hint: "Paste JSON/JSON5  Ctrl+S / Ctrl+D import  Esc cancel" },
    );
}

function executeImportJson(rawText: string): string | null {
    const course = curCourse();
    if (!course) return "No course selected";
    const trimmed = rawText.trim();
    if (!trimmed) return "Paste JSON or JSON5 first";

    let parsed: any;
    try {
        const val = extractJson(trimmed);
        parsed = Array.isArray(val) && val.length === 1 && typeof val[0] === "object" && !Array.isArray(val[0]) ? val[0] : val;
    } catch (e: any) {
        return `JSON parse failed: ${e.message}`;
    }

    const writeQs = (lessonObj: Lesson, rawQs: any[]): number => {
        let added = 0;
        for (let i = 0; i < rawQs.length; i++) {
            const rq = rawQs[i];
            const qid = slug(rq?.id ?? `${lessonObj.id}-q${lessonObj.questions.length + 1}`);
            const nq = normaliseQ({ ...rq, id: qid }, qid);
            questions.set(nq.id, nq);
            saveQuestionFile(nq);
            if (!lessonObj.questions.includes(nq.id)) {
                lessonObj.questions.push(nq.id);
                added++;
            }
        }
        saveLessonFile(lessonObj);
        return added;
    };

    const rawLessons = Array.isArray(parsed?.lessons) ? parsed.lessons : null;
    if (rawLessons) {
        if (!rawLessons.length) return "lessons[] is empty";
        const activeTopic = level === "lessons" || level === "topics" ? curTopic() : undefined;
        const topicId = activeTopic ? activeTopic.topic_id : slug(parsed?.topic_id ?? parsed?.title ?? "imported-topic");
        const topicTitle = activeTopic ? activeTopic.title : String(parsed?.title ?? humanise(topicId));
        const lessonIds: string[] = [];
        let qTotal = 0;

        for (let li = 0; li < rawLessons.length; li++) {
            const rl = rawLessons[li];
            const lid = slug(rl?.id ?? rl?.title ?? `${topicId}-lesson-${li + 1}`);
            const lObj: Lesson = {
                id: lid,
                title: String(rl?.title ?? humanise(lid)),
                read_content: String(rl?.read_content ?? ""),
                prerequisites: Array.isArray(rl?.prerequisites) ? rl.prerequisites.map(String) : [],
                questions: [],
            };
            if (Array.isArray(rl?.questions)) qTotal += writeQs(lObj, rl.questions);
            lessons.set(lid, lObj);
            saveLessonFile(lObj);
            lessonIds.push(lid);
        }

        const tObj: Topic = activeTopic
            ? {
                  ...activeTopic,
                  lessons: [...activeTopic.lessons, ...lessonIds.filter((id) => !activeTopic.lessons.includes(id))],
              }
            : {
                  topic_id: topicId,
                  title: topicTitle,
                  lessons: lessonIds,
                  filePath: join(course.dirPath, "topics", `${topicId}.json5`),
              };
        saveTopicFile(tObj);
        const ex = course.topics.findIndex((t) => t.topic_id === topicId);
        if (ex >= 0) course.topics[ex] = tObj;
        else course.topics.push(tObj);
        saveCourseIndex(course);
        queuePipeline("import", course.id, `topic ${topicId} (${lessonIds.length}l, ${qTotal}q)`);
        pushLog(`Imported topic ${topicId}: ${lessonIds.length} lesson(s), ${qTotal} question(s)`);
        return null;
    }

    const rawQs = Array.isArray(parsed?.questions) ? parsed.questions : Array.isArray(parsed) ? parsed : null;
    const targetLesson = curLesson();
    if (rawQs && targetLesson) {
        if (!rawQs.length) return "questions[] is empty";
        const added = writeQs(targetLesson, rawQs);
        queuePipeline("import", targetLesson.id, `${added} question(s)`);
        pushLog(`Imported ${added} question(s) into lesson ${targetLesson.id}`);
        return null;
    }

    return "Expected { topic_id, title, lessons: [...] } or { questions: [...] } while inside a lesson";
}

function openBulkHintsView() {
    const scopeOpts = ["lesson", "topic", "course", "all"];
    const defaultScope = curLesson() ? "lesson" : curTopic() ? "topic" : curCourse() ? "course" : "all";
    const fields: EditorField[] = [
        makeField({ key: "scope", label: "Scope", kind: "enum", value: defaultScope, options: scopeOpts }),
        makeField({ key: "needHint", label: "Fill missing hints", kind: "bool", value: "true" }),
        makeField({ key: "needExp", label: "Fill missing explanations", kind: "bool", value: "true" }),
        makeField({ key: "limit", label: "Max items in this single request", kind: "number", value: "60" }),
        makeField({ key: "run", label: "Action", kind: "action", value: "Generate Missing Hints/Explanations (1 Request)", onAction: () => void executeBulkHints(fields) }),
    ];
    openEditor(
        "bulk",
        `Bulk AI Hints & Explanations (${settings.aiProvider}:${settings.aiModel})`,
        fields,
        () => {
            void executeBulkHints(fields);
            return null;
        },
        {
            preview: () => {
                const scope = fields[0].value as "lesson" | "topic" | "course" | "all";
                const items = collectMissingHintExp(scope, fields[1].value === "true", fields[2].value === "true");
                return [`{${T.accent}-fg}Matched:{/} ${items.length} question(s)/part(s) missing selected field(s)`];
            },
            hint: "Tab move  Space toggle  Enter/Ctrl+S run 1 bulk request  Esc cancel",
        },
    );
}

async function executeBulkHints(fields: EditorField[]) {
    if (aiBusy) return;
    const scope = fields[0].value as "lesson" | "topic" | "course" | "all";
    const needHint = fields[1].value === "true";
    const needExp = fields[2].value === "true";
    const limit = Math.max(1, Number(fields[3].value) || 60);
    if (!needHint && !needExp) {
        setStatus("Enable at least one of hints or explanations");
        return;
    }
    const items = collectMissingHintExp(scope, needHint, needExp).slice(0, limit);
    if (!items.length) {
        setStatus("Nothing missing hint/explanation in that scope");
        viewMode = "browse";
        renderAll();
        return;
    }
    viewMode = "browse";
    renderAll();
    startAiTimer(`AI bulk filling ${items.length} item(s)`);
    const payload = items.map((it) => ({
        id: it.id,
        type: it.question.type,
        prompt: it.question.prompt,
        constrained: [...(it.parent?.constrained ?? []), ...it.question.constrained],
        derived: [...(it.parent?.derived ?? []), ...it.question.derived],
        answers: it.question.answers ?? [],
        missing: it.missing,
    }));
    try {
        const { text, usage, finishReason } = await callAiOnce(buildBulkHintExpPrompt(), JSON.stringify(payload));
        mkdirSync(REPO_ROOT, { recursive: true });
        writeFileSync(AI_RAW_PATH, text, "utf-8");
        pushLog(`Bulk AI completed: ${usage}, finish=${finishReason}, items=${items.length}`);
        if (finishReason === "MAX_TOKENS" || finishReason === "length") {
            throw new Error("Bulk output truncated — lower limit or raise aiMaxTokens. Raw saved to .ai-last-raw.txt");
        }
        const parsed = extractJson(text);
        const updates: any[] = Array.isArray(parsed?.updates) ? parsed.updates : [];
        const byId = new Map<string, any>();
        updates.forEach((u) => {
            if (u && typeof u.id === "string") byId.set(u.id, u);
        });
        const touchedParents = new Set<string>();
        let applied = 0;
        for (const it of items) {
            const upd = byId.get(it.id);
            if (!upd) continue;
            let changed = false;
            if (it.missing.includes("hint") && typeof upd.hint === "string" && upd.hint.trim()) {
                it.question.hint = normaliseLatex(upd.hint.trim());
                changed = true;
            }
            if (it.missing.includes("explanation") && typeof upd.explanation === "string" && upd.explanation.trim()) {
                it.question.explanation = normaliseLatex(upd.explanation.trim());
                changed = true;
            }
            if (!changed) continue;
            applied++;
            if (it.parent !== undefined && it.partIndex !== undefined) {
                const entry = getPartEntries(it.parent, questions)[it.partIndex];
                setPartEntry(it.parent, it.partIndex, it.question, entry?.variable_mapping);
                touchedParents.add(it.parent.id);
            } else {
                saveQuestionFile(it.question);
            }
        }
        for (const pid of touchedParents) {
            const pq = questions.get(pid);
            if (pq) saveQuestionFile(pq);
        }
        if (applied > 0) queuePipeline("ai-bulk", scope, `hints/explanations for ${applied} item(s)`);
        renderAll();
        setStatus(`Bulk AI updated ${applied}/${items.length} item(s) (${usage})`);
    } catch (e: any) {
        pushLog(`Bulk AI ERROR: ${e.message}`);
        setStatus(`Bulk AI failed: ${trunc(e.message, 85)} (press L)`);
    } finally {
        stopAiTimer();
    }
}

function openPrereqPicker(l: Lesson, targetField: EditorField) {
    const existing = new Set(targetField.value.split(",").map((s) => s.trim()).filter(Boolean));
    pickerTitle = `Select Prerequisites for ${l.id}`;
    pickerItems = Array.from(lessons.values())
        .filter((x) => x.id !== l.id)
        .sort((a, b) => natSort(a.id, b.id))
        .map((x) => ({ id: x.id, label: `${x.id} — ${x.title}`, selected: existing.has(x.id) }));
    pickerIdx = 0;
    pickerScroll = 0;
    pickerConfirmFn = (ids) => {
        targetField.value = ids.join(", ");
        targetField.cursor = targetField.value.length;
        editorDirty = true;
        viewMode = "editor";
        renderAll();
    };
    viewMode = "picker";
    renderAll();
}

function openLinkExistingPicker() {
    if (level === "lessons" && curTopic()) {
        const t = curTopic()!;
        const inTopic = new Set(t.lessons);
        pickerTitle = `Link Existing Lessons into ${t.topic_id}`;
        pickerItems = Array.from(lessons.values())
            .filter((x) => !inTopic.has(x.id))
            .sort((a, b) => natSort(a.id, b.id))
            .map((x) => ({ id: x.id, label: `${x.id} — ${x.title} (${x.questions.length}q)`, selected: false }));
        pickerIdx = 0;
        pickerScroll = 0;
        pickerConfirmFn = (ids) => {
            if (ids.length) {
                t.lessons.push(...ids);
                saveTopicFile(t);
                queuePipeline("link", t.topic_id, `${ids.length} lesson(s)`);
                setStatus(`Linked ${ids.length} lesson(s)`);
            }
            viewMode = "browse";
            renderAll();
        };
        viewMode = "picker";
        renderAll();
    } else if (level === "questions" && curLesson()) {
        const l = curLesson()!;
        const inLesson = new Set(l.questions);
        pickerTitle = `Link Existing Questions into ${l.id}`;
        pickerItems = Array.from(questions.values())
            .filter((x) => !inLesson.has(x.id))
            .sort((a, b) => natSort(a.id, b.id))
            .map((x) => ({ id: x.id, label: `[${x.type}] ${x.id} — ${truncateSingle(x.prompt, 44)}`, selected: false }));
        pickerIdx = 0;
        pickerScroll = 0;
        pickerConfirmFn = (ids) => {
            if (ids.length) {
                l.questions.push(...ids);
                saveLessonFile(l);
                queuePipeline("link", l.id, `${ids.length} question(s)`);
                setStatus(`Linked ${ids.length} question(s)`);
            }
            viewMode = "browse";
            renderAll();
        };
        viewMode = "picker";
        renderAll();
    } else {
        setStatus("Open a topic (lessons) or lesson (questions) to link existing items");
    }
}

function openOrphansView() {
    orphanItems = findUnused();
    orphanFilter = "all";
    orphanIdx = 0;
    orphanScroll = 0;
    viewMode = "orphans";
    renderAll();
}

function deleteOrphanList(targets: OrphanItem[]) {
    if (!targets.length) return;
    const savedLessons = new Map<string, Lesson>();
    const savedQuestions = new Map<string, Question>();
    const affectedPrereqs: Array<{ lesson: Lesson; prev: string[] }> = [];
    for (const item of targets) {
        if (item.kind === "lesson") {
            const l = lessons.get(item.id);
            if (!l) continue;
            savedLessons.set(item.id, clone(l));
            const fp = join(LESSONS_DIR, `${item.id}.json5`);
            if (existsSync(fp)) rmSync(fp, { force: true });
            lessons.delete(item.id);
            for (const other of lessons.values()) {
                if (other.prerequisites.includes(item.id)) {
                    affectedPrereqs.push({ lesson: other, prev: [...other.prerequisites] });
                    other.prerequisites = other.prerequisites.filter((p) => p !== item.id);
                    saveLessonFile(other);
                }
            }
        } else {
            const q = questions.get(item.id);
            if (!q) continue;
            savedQuestions.set(item.id, clone(q));
            const fp = join(QUESTIONS_DIR, `${item.id}.json5`);
            if (existsSync(fp)) rmSync(fp, { force: true });
            questions.delete(item.id);
        }
    }
    undoStack.push({
        label: `restore ${targets.length} unused item(s)`,
        apply: () => {
            for (const [id, l] of savedLessons) {
                lessons.set(id, l);
                saveLessonFile(l);
            }
            for (const [id, q] of savedQuestions) {
                questions.set(id, q);
                saveQuestionFile(q);
            }
            for (const p of affectedPrereqs) {
                p.lesson.prerequisites = p.prev;
                saveLessonFile(p.lesson);
            }
        },
    });
    queuePipeline("cleanup", "curriculum", `remove ${targets.length} unused item(s)`);
    orphanItems = findUnused();
    setStatus(`Deleted ${targets.length} unused item(s) (u to undo)`);
    renderAll();
}

function openValidatorView() {
    valIssues = validateCurriculum();
    valIdx = 0;
    valScroll = 0;
    viewMode = "validator";
    renderAll();
}

function getJumpMatches(): JumpItem[] {
    const items: JumpItem[] = [];
    for (let ci = 0; ci < courses.length; ci++) {
        const c = courses[ci];
        items.push({
            label: `[course] ${c.title}`,
            detail: c.id,
            run: () => {
                cIdx = ci;
                level = "topics";
                tIdx = 0;
                filterText = "";
                browseScroll = 0;
                viewMode = "browse";
                renderAll();
            },
        });
        for (let ti = 0; ti < c.topics.length; ti++) {
            const t = c.topics[ti];
            items.push({
                label: `[topic] ${t.title}`,
                detail: `${c.id}/${t.topic_id}`,
                run: () => {
                    cIdx = ci;
                    tIdx = ti;
                    level = "lessons";
                    lIdx = 0;
                    filterText = "";
                    browseScroll = 0;
                    viewMode = "browse";
                    renderAll();
                },
            });
            for (let li = 0; li < t.lessons.length; li++) {
                const lid = t.lessons[li];
                const l = lessons.get(lid);
                if (!l) continue;
                items.push({
                    label: `[lesson] ${l.title}`,
                    detail: `${c.id}/${t.topic_id}/${lid}`,
                    run: () => {
                        cIdx = ci;
                        tIdx = ti;
                        lIdx = li;
                        level = "questions";
                        qIdx = 0;
                        filterText = "";
                        browseScroll = 0;
                        viewMode = "browse";
                        renderAll();
                    },
                });
                for (let qi = 0; qi < l.questions.length; qi++) {
                    const qid = l.questions[qi];
                    const q = questions.get(qid);
                    if (!q) continue;
                    items.push({
                        label: `[${q.type}] ${q.id}`,
                        detail: `${l.id}`,
                        run: () => {
                            cIdx = ci;
                            tIdx = ti;
                            lIdx = li;
                            qIdx = qi;
                            level = "questions";
                            filterText = "";
                            browseScroll = 0;
                            viewMode = "browse";
                            renderAll();
                        },
                    });
                }
            }
        }
    }
    const q = jumpQuery.trim().toLowerCase();
    if (!q) return items.slice(0, 80);
    return items.filter((it) => `${it.label} ${it.detail}`.toLowerCase().includes(q)).slice(0, 80);
}

function triggerEditorSave(closeAfter: boolean) {
    if (!editorSaveFn) return;
    const err = editorSaveFn();
    if (err) {
        setStatus(`Error: ${err}`);
        return;
    }
    editorDirty = false;
    editorConfirmLeave = false;
    setStatus("Saved");
    if (closeAfter) {
        editorSaveFn = null;
        editorLivePreviewFn = null;
        activeParentForVars = undefined;
        editorAiAutofillFn = null;
        const ret = editorReturnFn;
        editorReturnFn = null;
        if (ret) {
            ret();
            return;
        }
        viewMode = "browse";
    }
    renderAll();
}

function handleFieldTextKey(f: EditorField, ch: string, key: any): boolean {
    const k = key ?? {};
    const multiline = f.kind === "multiline";

    if (k.meta && /^[1-9]$/.test(k.name || ch || "") && f.allowVars) {
        const names = getLiveVarNames();
        const idx = Number(k.name || ch) - 1;
        if (names[idx]) {
            const ins = `[[${names[idx]}]]`;
            f.value = f.value.slice(0, f.cursor) + ins + f.value.slice(f.cursor);
            f.cursor += ins.length;
            editorDirty = true;
            return true;
        }
        return false;
    }

    if (k.name === "left") {
        if (k.ctrl) {
            let p = f.cursor;
            while (p > 0 && /\s/.test(f.value[p - 1])) p--;
            while (p > 0 && !/\s/.test(f.value[p - 1])) p--;
            f.cursor = p;
        } else {
            f.cursor = Math.max(0, f.cursor - 1);
        }
        return true;
    }
    if (k.name === "right") {
        if (k.ctrl) {
            let p = f.cursor;
            while (p < f.value.length && /\s/.test(f.value[p])) p++;
            while (p < f.value.length && !/\s/.test(f.value[p])) p++;
            f.cursor = p;
        } else {
            f.cursor = Math.min(f.value.length, f.cursor + 1);
        }
        return true;
    }
    if (k.name === "home" || (k.ctrl && k.name === "a")) {
        const { row, lines } = getCursorRowCol(f.value, f.cursor);
        f.cursor = rowColToCursor(lines, row, 0);
        return true;
    }
    if (k.name === "end" || (k.ctrl && k.name === "e")) {
        const { row, lines } = getCursorRowCol(f.value, f.cursor);
        f.cursor = rowColToCursor(lines, row, lines[row].length);
        return true;
    }
    if (k.name === "up" && multiline) {
        const { row, col, lines } = getCursorRowCol(f.value, f.cursor);
        if (row === 0) return false;
        f.cursor = rowColToCursor(lines, row - 1, col);
        return true;
    }
    if (k.name === "down" && multiline) {
        const { row, col, lines } = getCursorRowCol(f.value, f.cursor);
        if (row >= lines.length - 1) return false;
        f.cursor = rowColToCursor(lines, row + 1, col);
        return true;
    }
    if (k.name === "backspace") {
        if (f.cursor > 0) {
            f.value = f.value.slice(0, f.cursor - 1) + f.value.slice(f.cursor);
            f.cursor--;
            editorDirty = true;
        }
        return true;
    }
    if (k.name === "delete") {
        if (f.cursor < f.value.length) {
            f.value = f.value.slice(0, f.cursor) + f.value.slice(f.cursor + 1);
            editorDirty = true;
        }
        return true;
    }
    if (k.ctrl && k.name === "u") {
        const { row, lines } = getCursorRowCol(f.value, f.cursor);
        const start = rowColToCursor(lines, row, 0);
        f.value = f.value.slice(0, start) + f.value.slice(f.cursor);
        f.cursor = start;
        editorDirty = true;
        return true;
    }
    if (k.ctrl && k.name === "k") {
        const { row, lines } = getCursorRowCol(f.value, f.cursor);
        const end = rowColToCursor(lines, row, lines[row].length);
        f.value = f.value.slice(0, f.cursor) + f.value.slice(end);
        editorDirty = true;
        return true;
    }
    if (k.ctrl && k.name === "w") {
        let p = f.cursor;
        while (p > 0 && /\s/.test(f.value[p - 1])) p--;
        while (p > 0 && !/\s/.test(f.value[p - 1])) p--;
        f.value = f.value.slice(0, p) + f.value.slice(f.cursor);
        f.cursor = p;
        editorDirty = true;
        return true;
    }
    if (k.name === "return" || k.name === "enter") {
        if (!multiline) return false;
        f.value = f.value.slice(0, f.cursor) + "\n" + f.value.slice(f.cursor);
        f.cursor++;
        editorDirty = true;
        return true;
    }
    if (ch && !k.ctrl && !k.meta && k.name !== "tab" && k.name !== "escape") {
        if (ch === "\r" || ch === "\n") return false;
        if (f.kind === "number" && !/^[0-9.\-]$/.test(ch)) return true;
        const clean = ch.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        f.value = f.value.slice(0, f.cursor) + clean + f.value.slice(f.cursor);
        f.cursor += clean.length;
        editorDirty = true;
        return true;
    }
    return false;
}

let renderQueued = false;
function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    setImmediate(() => {
        renderQueued = false;
        renderAll();
    });
}

function handleEditorKey(ch: string, key: any) {
    const k = key ?? {};
    const f = editorFields[editorFocus];
    if (!f) return;

    if (k.name === "escape") {
        if (editorDirty && !editorConfirmLeave && (viewMode === "editor" || viewMode === "settings")) {
            editorConfirmLeave = true;
            setStatus("Unsaved changes — press Esc again to discard, Ctrl+S to save");
            return;
        }
        editorConfirmLeave = false;
        editorDirty = false;
        editorSaveFn = null;
        editorLivePreviewFn = null;
        activeParentForVars = undefined;
        editorAiAutofillFn = null;
        const ret = editorReturnFn;
        editorReturnFn = null;
        if (ret) {
            ret();
            return;
        }
        viewMode = "browse";
        setStatus("Cancelled");
        renderAll();
        return;
    }
    editorConfirmLeave = false;

    if (k.ctrl && k.name === "g" && editorAiAutofillFn) {
        editorAiAutofillFn();
        return;
    }
    if (k.ctrl && k.name === "s") {
        if (viewMode === "ai" || viewMode === "bulk") {
            editorSaveFn?.();
            return;
        }
        triggerEditorSave(false);
        return;
    }
    if ((k.ctrl && k.name === "d") || (k.ctrl && (k.name === "enter" || k.name === "return"))) {
        if (viewMode === "ai" || viewMode === "bulk") {
            editorSaveFn?.();
            return;
        }
        triggerEditorSave(true);
        return;
    }
    if (k.name === "tab") {
        const dir = k.shift ? -1 : 1;
        editorFocus = (editorFocus + dir + editorFields.length) % editorFields.length;
        renderAll();
        return;
    }

    if (f.kind === "enum") {
        const opts = f.options ?? [];
        const cur = Math.max(0, opts.indexOf(f.value));
        if (k.name === "left" || k.name === "h") {
            f.value = opts[(cur - 1 + opts.length) % opts.length];
            editorDirty = true;
            if (f.key === "type" && typeof (openQuestionEditor as any)._rebuild === "function") {
                (openQuestionEditor as any)._rebuild("type");
                return;
            }
            renderAll();
            return;
        }
        if (k.name === "right" || k.name === "l" || k.name === "space") {
            f.value = opts[(cur + 1) % opts.length];
            editorDirty = true;
            if (f.key === "type" && typeof (openQuestionEditor as any)._rebuild === "function") {
                (openQuestionEditor as any)._rebuild("type");
                return;
            }
            renderAll();
            return;
        }
        if (k.name === "up" || k.name === "k") {
            editorFocus = (editorFocus - 1 + editorFields.length) % editorFields.length;
            renderAll();
            return;
        }
        if (k.name === "down" || k.name === "j" || k.name === "enter" || k.name === "return") {
            editorFocus = (editorFocus + 1) % editorFields.length;
            renderAll();
            return;
        }
        return;
    }

    if (f.kind === "bool") {
        if (k.name === "space" || k.name === "left" || k.name === "right" || k.name === "enter" || k.name === "return") {
            f.value = f.value === "true" ? "false" : "true";
            editorDirty = true;
            renderAll();
            return;
        }
        if (k.name === "up" || k.name === "k") {
            editorFocus = (editorFocus - 1 + editorFields.length) % editorFields.length;
            renderAll();
            return;
        }
        if (k.name === "down" || k.name === "j") {
            editorFocus = (editorFocus + 1) % editorFields.length;
            renderAll();
            return;
        }
        return;
    }

    if (f.kind === "action") {
        if (k.name === "enter" || k.name === "return" || k.name === "space") {
            f.onAction?.();
            return;
        }
        if (k.name === "up" || k.name === "k") {
            editorFocus = (editorFocus - 1 + editorFields.length) % editorFields.length;
            renderAll();
            return;
        }
        if (k.name === "down" || k.name === "j") {
            editorFocus = (editorFocus + 1) % editorFields.length;
            renderAll();
            return;
        }
        return;
    }

    if (handleFieldTextKey(f, ch, k)) {
        scheduleRender();
        return;
    }

    if (k.name === "up") {
        editorFocus = (editorFocus - 1 + editorFields.length) % editorFields.length;
        renderAll();
        return;
    }
    if (k.name === "down" || ((k.name === "enter" || k.name === "return") && f.kind !== "multiline")) {
        editorFocus = (editorFocus + 1) % editorFields.length;
        renderAll();
        return;
    }
}

async function addAtCurrentLevel() {
    if (level === "courses") {
        const title = await askShortInput("New Course", "Course title:", "");
        if (!title?.trim()) return;
        const id = slug(title);
        if (courses.some((c) => c.id === id)) {
            setStatus(`Course "${id}" already exists`);
            return;
        }
        const dirPath = join(COURSES_DIR, id);
        const course: Course = {
            id,
            title: title.trim(),
            level: "A-Level",
            exam_board: "AQA",
            grade_scale: "A*-E",
            topics: [],
            dirPath,
            indexPath: join(dirPath, "index.json5"),
        };
        courses.push(course);
        cIdx = courses.length - 1;
        saveCourseIndex(course);
        saveRootIndex(courses);
        queuePipeline("create", id, `course ${id}`);
        openCourseEditor(course);
        return;
    }
    if (level === "topics" && curCourse()) {
        const c = curCourse()!;
        const title = await askShortInput("New Topic", "Topic title:", "");
        if (!title?.trim()) return;
        const tid = slug(title);
        const t: Topic = {
            topic_id: tid,
            title: title.trim(),
            lessons: [],
            filePath: join(c.dirPath, "topics", `${tid}.json5`),
        };
        c.topics.push(t);
        tIdx = c.topics.length - 1;
        saveTopicFile(t);
        saveCourseIndex(c);
        queuePipeline("create", c.id, `topic ${tid}`);
        openTopicEditor(c, t);
        return;
    }
    if (level === "lessons" && curTopic()) {
        const t = curTopic()!;
        const title = await askShortInput("New Lesson", "Lesson title:", "");
        if (!title?.trim()) return;
        let lid = slug(title);
        let n = 2;
        while (lessons.has(lid)) lid = `${slug(title)}-${n++}`;
        const l: Lesson = { id: lid, title: title.trim(), read_content: "", prerequisites: [], questions: [] };
        lessons.set(lid, l);
        t.lessons.push(lid);
        lIdx = t.lessons.length - 1;
        saveLessonFile(l);
        saveTopicFile(t);
        queuePipeline("create", t.topic_id, `lesson ${lid}`);
        openLessonEditor(l);
        return;
    }
    if (level === "questions" && curLesson()) {
        const l = curLesson()!;
        let qid = `${l.id}-q${l.questions.length + 1}`;
        let n = 1;
        while (questions.has(qid)) qid = `${l.id}-q${l.questions.length + n++}`;
        const q = normaliseQ({ id: qid, type: settings.defaultQuestionType, marks: settings.defaultMarks }, qid);
        questions.set(qid, q);
        l.questions.push(qid);
        qIdx = l.questions.length - 1;
        saveQuestionFile(q);
        saveLessonFile(l);
        queuePipeline("create", l.id, `question ${qid}`);
        openQuestionEditor(q);
        return;
    }
    if (level === "parts" && curQuestion()) {
        const parent = curQuestion()!;
        if (!parent.parts) parent.parts = [];
        const pid = `${parent.id}-part-${parent.parts.length + 1}`;
        const partQ = normaliseQ({ id: pid, type: "maths", marking_type: "cas", marks: 1 }, pid);
        parent.parts.push(cleanQ(partQ));
        pIdx = parent.parts.length - 1;
        saveQuestionFile(parent);
        queuePipeline("create", parent.id, `part ${pid}`);
        openQuestionEditor(partQ, { parent, partIdx: pIdx });
    }
}

function editCurrent(focusKey?: string) {
    if (level === "courses" && curCourse()) openCourseEditor(curCourse()!);
    else if (level === "topics" && curCourse() && curTopic()) openTopicEditor(curCourse()!, curTopic()!);
    else if (level === "lessons" && curLesson()) openLessonEditor(curLesson()!);
    else if (level === "questions" && curQuestion()) openQuestionEditor(curQuestion()!, { focusKey });
    else if (level === "parts" && curQuestion() && curPartEntry()) {
        const pe = curPartEntry()!;
        openQuestionEditor(pe.question, { focusKey, parent: curQuestion()!, partIdx: pIdx, mapping: pe.variable_mapping });
    }
}

function deleteCurrent() {
    if (level === "courses" && curCourse()) {
        const c = curCourse()!;
        const run = () => {
            const idx = cIdx;
            courses.splice(idx, 1);
            if (existsSync(c.dirPath)) rmSync(c.dirPath, { recursive: true, force: true });
            saveRootIndex(courses);
            cIdx = Math.max(0, Math.min(cIdx, courses.length - 1));
            queuePipeline("delete", "courses", c.id);
            setStatus(`Deleted course ${c.id}`);
            renderAll();
        };
        if (settings.confirmDelete) {
            pendingConfirm = { text: `Delete course "${c.id}" and its folder?`, options: [{ key: "y", label: "delete", run }] };
            renderFooter();
            screen.render();
        } else run();
        return;
    }
    if (level === "topics" && curCourse() && curTopic()) {
        const c = curCourse()!;
        const t = curTopic()!;
        const idx = tIdx;
        const run = () => {
            c.topics.splice(idx, 1);
            if (existsSync(t.filePath)) rmSync(t.filePath, { force: true });
            saveCourseIndex(c);
            undoStack.push({
                label: `restore topic ${t.topic_id}`,
                apply: () => {
                    c.topics.splice(idx, 0, t);
                    saveTopicFile(t);
                    saveCourseIndex(c);
                },
            });
            tIdx = Math.max(0, Math.min(tIdx, c.topics.length - 1));
            queuePipeline("delete", c.id, `topic ${t.topic_id}`);
            setStatus(`Deleted topic ${t.topic_id}`);
            renderAll();
        };
        if (settings.confirmDelete) {
            pendingConfirm = { text: `Delete topic "${t.topic_id}"?`, options: [{ key: "y", label: "delete", run }] };
            renderFooter();
            screen.render();
        } else run();
        return;
    }
    if (level === "lessons" && curTopic() && curLessonId()) {
        const t = curTopic()!;
        const lid = curLessonId()!;
        const idx = lIdx;
        const unlink = () => {
            t.lessons.splice(idx, 1);
            saveTopicFile(t);
            undoStack.push({
                label: `relink lesson ${lid}`,
                apply: () => {
                    t.lessons.splice(idx, 0, lid);
                    saveTopicFile(t);
                },
            });
            lIdx = Math.max(0, Math.min(lIdx, t.lessons.length - 1));
            queuePipeline("unlink", t.topic_id, `lesson ${lid}`);
            setStatus(`Unlinked lesson ${lid}`);
            renderAll();
        };
        const delFile = () => {
            const saved = lessons.get(lid) ? clone(lessons.get(lid)!) : null;
            for (const c of courses) {
                for (const tp of c.topics) {
                    if (tp.lessons.includes(lid)) {
                        tp.lessons = tp.lessons.filter((x) => x !== lid);
                        saveTopicFile(tp);
                    }
                }
            }
            const fp = join(LESSONS_DIR, `${lid}.json5`);
            if (existsSync(fp)) rmSync(fp, { force: true });
            lessons.delete(lid);
            if (saved) {
                undoStack.push({
                    label: `restore lesson ${lid}`,
                    apply: () => {
                        lessons.set(lid, saved);
                        saveLessonFile(saved);
                        t.lessons.splice(idx, 0, lid);
                        saveTopicFile(t);
                    },
                });
            }
            lIdx = Math.max(0, Math.min(lIdx, t.lessons.length - 1));
            queuePipeline("delete", "lessons", lid);
            setStatus(`Deleted lesson file ${lid}`);
            renderAll();
        };
        if (settings.confirmDelete) {
            pendingConfirm = {
                text: `Lesson "${lid}":`,
                options: [
                    { key: "u", label: "unlink from topic", run: unlink },
                    { key: "d", label: "delete file globally", run: delFile },
                ],
            };
            renderFooter();
            screen.render();
        } else unlink();
        return;
    }
    if (level === "questions" && curLesson() && curQuestionId()) {
        const l = curLesson()!;
        const qid = curQuestionId()!;
        const idx = qIdx;
        const unlink = () => {
            l.questions.splice(idx, 1);
            saveLessonFile(l);
            undoStack.push({
                label: `relink question ${qid}`,
                apply: () => {
                    l.questions.splice(idx, 0, qid);
                    saveLessonFile(l);
                },
            });
            qIdx = Math.max(0, Math.min(qIdx, l.questions.length - 1));
            queuePipeline("unlink", l.id, `question ${qid}`);
            setStatus(`Unlinked question ${qid}`);
            renderAll();
        };
        const delFile = () => {
            const saved = questions.get(qid) ? clone(questions.get(qid)!) : null;
            for (const ls of lessons.values()) {
                if (ls.questions.includes(qid)) {
                    ls.questions = ls.questions.filter((x) => x !== qid);
                    saveLessonFile(ls);
                }
            }
            const fp = join(QUESTIONS_DIR, `${qid}.json5`);
            if (existsSync(fp)) rmSync(fp, { force: true });
            questions.delete(qid);
            if (saved) {
                undoStack.push({
                    label: `restore question ${qid}`,
                    apply: () => {
                        questions.set(qid, saved);
                        saveQuestionFile(saved);
                        l.questions.splice(idx, 0, qid);
                        saveLessonFile(l);
                    },
                });
            }
            qIdx = Math.max(0, Math.min(qIdx, l.questions.length - 1));
            queuePipeline("delete", "questions", qid);
            setStatus(`Deleted question file ${qid}`);
            renderAll();
        };
        if (settings.confirmDelete) {
            pendingConfirm = {
                text: `Question "${qid}":`,
                options: [
                    { key: "u", label: "unlink from lesson", run: unlink },
                    { key: "d", label: "delete file globally", run: delFile },
                ],
            };
            renderFooter();
            screen.render();
        } else unlink();
        return;
    }
    if (level === "parts" && curQuestion() && curQuestion()!.parts?.length) {
        const parent = curQuestion()!;
        const idx = pIdx;
        const removed = parent.parts!.splice(idx, 1)[0];
        saveQuestionFile(parent);
        undoStack.push({
            label: `restore part in ${parent.id}`,
            apply: () => {
                parent.parts!.splice(idx, 0, removed);
                saveQuestionFile(parent);
            },
        });
        pIdx = Math.max(0, Math.min(pIdx, parent.parts!.length - 1));
        queuePipeline("delete", parent.id, `part #${idx + 1}`);
        setStatus(`Removed part #${idx + 1}`);
        renderAll();
    }
}

function reorderCurrent(dir: -1 | 1) {
    const swap = <T,>(arr: T[], i: number, j: number) => {
        if (j < 0 || j >= arr.length) return false;
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
        return true;
    };
    if (level === "courses" && swap(courses, cIdx, cIdx + dir)) {
        cIdx += dir;
        saveRootIndex(courses);
        queuePipeline("reorder", "courses", courses[cIdx].id);
        renderAll();
    } else if (level === "topics" && curCourse() && swap(curCourse()!.topics, tIdx, tIdx + dir)) {
        tIdx += dir;
        saveCourseIndex(curCourse()!);
        queuePipeline("reorder", curCourse()!.id, curTopic()!.topic_id);
        renderAll();
    } else if (level === "lessons" && curTopic() && swap(curTopic()!.lessons, lIdx, lIdx + dir)) {
        lIdx += dir;
        saveTopicFile(curTopic()!);
        queuePipeline("reorder", curTopic()!.topic_id, curLessonId()!);
        renderAll();
    } else if (level === "questions" && curLesson() && swap(curLesson()!.questions, qIdx, qIdx + dir)) {
        qIdx += dir;
        saveLessonFile(curLesson()!);
        queuePipeline("reorder", curLesson()!.id, curQuestionId()!);
        renderAll();
    } else if (level === "parts" && curQuestion()?.parts && swap(curQuestion()!.parts!, pIdx, pIdx + dir)) {
        pIdx += dir;
        saveQuestionFile(curQuestion()!);
        queuePipeline("reorder", curQuestion()!.id, `part #${pIdx + 1}`);
        renderAll();
    }
}

function pasteQuestion() {
    if (!clipboardQ || !curLesson()) {
        setStatus("Yank a question first with y and open a lesson");
        return;
    }
    const l = curLesson()!;
    let newId = `${clipboardQ.id}-copy`;
    let n = 2;
    while (questions.has(newId)) newId = `${clipboardQ.id}-copy-${n++}`;
    const dup = clone(clipboardQ);
    dup.id = newId;
    if (Array.isArray(dup.parts)) {
        dup.parts = dup.parts.map((p, i) => {
            if (typeof p === "string") return p;
            if (p && typeof p === "object") {
                return { ...p, id: slug(`${newId}-part-${i + 1}`) };
            }
            return p;
        });
    }
    questions.set(newId, dup);
    saveQuestionFile(dup);
    l.questions.splice(qIdx + 1, 0, newId);
    qIdx = qIdx + 1;
    saveLessonFile(l);
    queuePipeline("duplicate", l.id, newId);
    setStatus(`Duplicated as ${newId}`);
    renderAll();
}

function undoLast() {
    const entry = undoStack.pop();
    if (!entry) {
        setStatus("Nothing to undo");
        return;
    }
    entry.apply();
    queuePipeline("undo", "curriculum", entry.label);
    setStatus(`Undid: ${entry.label}`);
    renderAll();
}

function shutdown() {
    if (syncTimer) clearTimeout(syncTimer);
    if (gitTimer) clearTimeout(gitTimer);
    if (aiTicker) clearInterval(aiTicker);
    screen.destroy();
    process.exit(0);
}

screen.on("keypress", (ch, key) => {
    const k = key ?? {};
    if (ch === "\r") {
        lastWasCR = true;
    } else if (ch === "\n" && lastWasCR) {
        lastWasCR = false;
        return;
    } else {
        lastWasCR = false;
    }

    if (k.ctrl && k.name === "c") {
        shutdown();
        return;
    }

    if (pendingConfirm) {
        if (k.name === "escape") {
            pendingConfirm = null;
            setStatus("Cancelled");
            return;
        }
        const opt = pendingConfirm.options.find((o) => o.key === ch || o.key === k.name);
        if (opt) {
            pendingConfirm = null;
            opt.run();
        }
        return;
    }

    if (viewMode === "prompt" && promptField) {
        if (k.name === "escape") {
            closePrompt(null);
            return;
        }
        if (k.name === "return" || k.name === "enter") {
            closePrompt(promptField.value);
            return;
        }
        if (handleFieldTextKey(promptField, ch, k)) scheduleRender();
        return;
    }

    if (viewMode === "jump") {
        const matches = getJumpMatches();
        if (k.name === "escape") {
            viewMode = "browse";
            renderAll();
            return;
        }
        if (k.name === "enter" || k.name === "return") {
            matches[jumpIdx]?.run();
            return;
        }
        if (k.name === "up") {
            jumpIdx = Math.max(0, jumpIdx - 1);
            renderAll();
            return;
        }
        if (k.name === "down") {
            jumpIdx = Math.min(Math.max(0, matches.length - 1), jumpIdx + 1);
            renderAll();
            return;
        }
        if (k.name === "backspace") {
            jumpQuery = jumpQuery.slice(0, -1);
            jumpIdx = 0;
            renderAll();
            return;
        }
        if (ch && !k.ctrl && !k.meta && ch !== "\r" && ch !== "\n") {
            jumpQuery += ch;
            jumpIdx = 0;
            renderAll();
        }
        return;
    }

    if (viewMode === "editor" || viewMode === "settings" || viewMode === "ai" || viewMode === "bulk") {
        handleEditorKey(ch, k);
        return;
    }

    if (viewMode === "picker") {
        if (k.name === "escape" || ch === "q") {
            pickerConfirmFn = null;
            viewMode = "browse";
            renderAll();
            return;
        }
        if (k.name === "down" || ch === "j") {
            pickerIdx = Math.min(Math.max(0, pickerItems.length - 1), pickerIdx + 1);
            renderAll();
            return;
        }
        if (k.name === "up" || ch === "k") {
            pickerIdx = Math.max(0, pickerIdx - 1);
            renderAll();
            return;
        }
        if (k.name === "space") {
            const it = pickerItems[pickerIdx];
            if (it) it.selected = !it.selected;
            renderAll();
            return;
        }
        if (k.name === "enter" || k.name === "return") {
            const fn = pickerConfirmFn;
            const ids = pickerItems.filter((x) => x.selected).map((x) => x.id);
            pickerConfirmFn = null;
            fn?.(ids);
            return;
        }
        return;
    }

    if (viewMode === "orphans") {
        const list = filteredOrphans();
        if (k.name === "escape" || ch === "q") {
            viewMode = "browse";
            renderAll();
            return;
        }
        if (k.name === "down" || ch === "j") {
            orphanIdx = Math.min(Math.max(0, list.length - 1), orphanIdx + 1);
            renderAll();
            return;
        }
        if (k.name === "up" || ch === "k") {
            orphanIdx = Math.max(0, orphanIdx - 1);
            renderAll();
            return;
        }
        if (k.name === "space") {
            if (list[orphanIdx]) list[orphanIdx].selected = !list[orphanIdx].selected;
            renderAll();
            return;
        }
        if (ch === "a") {
            const allSel = list.every((x) => x.selected);
            list.forEach((x) => (x.selected = !allSel));
            renderAll();
            return;
        }
        if (k.name === "tab") {
            const order: Array<"all" | "lesson" | "question"> = ["all", "lesson", "question"];
            orphanFilter = order[(order.indexOf(orphanFilter) + 1) % order.length];
            orphanIdx = 0;
            orphanScroll = 0;
            renderAll();
            return;
        }
        if (ch === "d") {
            const ticked = orphanItems.filter((x) => x.selected);
            if (!ticked.length) {
                setStatus("Tick items with Space first (or press D for all shown)");
                return;
            }
            pendingConfirm = {
                text: `Delete ${ticked.length} ticked unused item(s)?`,
                options: [{ key: "y", label: "delete", run: () => deleteOrphanList(ticked) }],
            };
            renderFooter();
            screen.render();
            return;
        }
        if (ch === "D") {
            if (!list.length) return;
            pendingConfirm = {
                text: `Delete ALL ${list.length} unused item(s) shown?`,
                options: [{ key: "y", label: "delete all", run: () => deleteOrphanList([...list]) }],
            };
            renderFooter();
            screen.render();
            return;
        }
        return;
    }

    if (viewMode === "validator") {
        if (k.name === "escape" || ch === "q") {
            viewMode = "browse";
            renderAll();
            return;
        }
        if (k.name === "down" || ch === "j") {
            valIdx = Math.min(Math.max(0, valIssues.length - 1), valIdx + 1);
            renderAll();
            return;
        }
        if (k.name === "up" || ch === "k") {
            valIdx = Math.max(0, valIdx - 1);
            renderAll();
            return;
        }
        if (ch === "r") {
            openValidatorView();
            return;
        }
        if (k.name === "enter" || k.name === "return") {
            valIssues[valIdx]?.jump?.();
            return;
        }
        return;
    }

    if (viewMode === "log" || viewMode === "diff" || viewMode === "help") {
        const ref = viewMode === "log" ? logScroll : viewMode === "diff" ? diffScroll : helpScroll;
        const setRef = (v: number) => {
            if (viewMode === "log") logScroll = Math.max(0, v);
            else if (viewMode === "diff") diffScroll = Math.max(0, v);
            else helpScroll = Math.max(0, v);
        };
        if (k.name === "escape" || ch === "q") {
            viewMode = "browse";
            renderAll();
            return;
        }
        if (k.name === "down" || ch === "j") {
            setRef(ref + 1);
            renderAll();
            return;
        }
        if (k.name === "up" || ch === "k") {
            setRef(ref - 1);
            renderAll();
            return;
        }
        if (k.name === "pagedown" || k.name === "space") {
            setRef(ref + 16);
            renderAll();
            return;
        }
        if (k.name === "pageup") {
            setRef(ref - 16);
            renderAll();
            return;
        }
        return;
    }

    if (k.ctrl && k.name === "p") {
        jumpQuery = "";
        jumpIdx = 0;
        jumpScroll = 0;
        viewMode = "jump";
        renderAll();
        return;
    }

    if (ch === "g") {
        if (gPending) {
            gPending = false;
            setLevelIdx(0);
            scrollOffset = 0;
            browseScroll = 0;
            renderAll();
            return;
        }
        gPending = true;
        return;
    }
    gPending = false;

    if (ch === "q") {
        shutdown();
        return;
    }
    if (k.name === "escape") {
        if (filterText) {
            filterText = "";
            scrollOffset = 0;
            browseScroll = 0;
            renderAll();
        }
        return;
    }
    if (ch === "/") {
        void askShortInput("Filter", "Filter current list (Esc clears):", filterText).then((v) => {
            if (v !== null) {
                filterText = v.trim();
                scrollOffset = 0;
                browseScroll = 0;
                renderAll();
            }
        });
        return;
    }

    const rows = getFilteredRows();
    const curPos = Math.max(0, rows.findIndex((r) => r.realIdx === getLevelIdx()));

    if (k.name === "down" || ch === "j") {
        if (rows.length) {
            const next = rows[Math.min(rows.length - 1, curPos + 1)];
            setLevelIdx(next.realIdx);
            lastSample = null;
            browseScroll = 0;
            renderAll();
        }
        return;
    }
    if (k.name === "up" || ch === "k") {
        if (rows.length) {
            const prev = rows[Math.max(0, curPos - 1)];
            setLevelIdx(prev.realIdx);
            lastSample = null;
            browseScroll = 0;
            renderAll();
        }
        return;
    }
    if (k.name === "end") {
        if (rows.length) {
            setLevelIdx(rows[rows.length - 1].realIdx);
            lastSample = null;
            browseScroll = 0;
            renderAll();
        }
        return;
    }
    if (k.name === "home") {
        if (rows.length) {
            setLevelIdx(rows[0].realIdx);
            lastSample = null;
            browseScroll = 0;
            renderAll();
        }
        return;
    }
    if (ch === "]" || k.name === "pagedown") {
        browseScroll += 10;
        renderAll();
        return;
    }
    if (ch === "[" || k.name === "pageup") {
        browseScroll = Math.max(0, browseScroll - 10);
        renderAll();
        return;
    }
    if (ch === "J") {
        reorderCurrent(1);
        return;
    }
    if (ch === "K") {
        reorderCurrent(-1);
        return;
    }

    if (k.name === "right" || ch === "l" || k.name === "enter" || k.name === "return") {
        if (level === "courses" && curCourse()) {
            level = "topics";
            tIdx = 0;
            scrollOffset = 0;
            browseScroll = 0;
            filterText = "";
            renderAll();
        } else if (level === "topics" && curTopic()) {
            level = "lessons";
            lIdx = 0;
            scrollOffset = 0;
            browseScroll = 0;
            filterText = "";
            renderAll();
        } else if (level === "lessons" && curLesson()) {
            level = "questions";
            qIdx = 0;
            scrollOffset = 0;
            browseScroll = 0;
            filterText = "";
            renderAll();
        } else if (level === "questions" && curQuestion()) {
            const q = curQuestion()!;
            if ((q.type === "multimaths" || q.type === "multistep") && k.name !== "enter" && k.name !== "return") {
                level = "parts";
                pIdx = 0;
                scrollOffset = 0;
                browseScroll = 0;
                filterText = "";
                renderAll();
            } else {
                editCurrent();
            }
        } else if (level === "parts" && curPartEntry()) {
            editCurrent();
        }
        return;
    }

    if (k.name === "left" || ch === "h") {
        if (level === "parts") {
            level = "questions";
            scrollOffset = 0;
            browseScroll = 0;
            filterText = "";
            renderAll();
        } else if (level === "questions") {
            level = "lessons";
            scrollOffset = 0;
            browseScroll = 0;
            filterText = "";
            renderAll();
        } else if (level === "lessons") {
            level = "topics";
            scrollOffset = 0;
            browseScroll = 0;
            filterText = "";
            renderAll();
        } else if (level === "topics") {
            level = "courses";
            scrollOffset = 0;
            browseScroll = 0;
            filterText = "";
            renderAll();
        }
        return;
    }

    if (ch === "e") editCurrent();
    else if (ch === "v") editCurrent("constrained");
    else if (ch === "c") editCurrent("constraints");
    else if (ch === "a") void addAtCurrentLevel();
    else if (ch === "o") openLinkExistingPicker();
    else if (ch === "d") deleteCurrent();
    else if (ch === "u") undoLast();
    else if (ch === "y") {
        const q = level === "parts" ? curPartEntry()?.question : curQuestion();
        if (q) {
            clipboardQ = clone(q);
            setStatus(`Yanked ${q.id}`);
        }
    } else if (ch === "p") pasteQuestion();
    else if (ch === "r") {
        const q = level === "parts" ? curPartEntry()?.question : curQuestion();
        if (q) {
            const parent = level === "parts" ? curQuestion() : undefined;
            const mapping = level === "parts" ? curPartEntry()?.variable_mapping : undefined;
            lastSample = sampleVariables(q, parent, mapping);
            browseScroll = 0;
            renderAll();
            setStatus(`Rerolled in ${lastSample.attempts} attempt(s)`);
        }
    } else if (ch === "A") openAiView();
    else if (ch === "I") openImportJsonView();
    else if (ch === "B") openBulkHintsView();
    else if (ch === "S") {
        const stats = splitAll();
        courses = loadCoursesStore();
        lessons = loadLessonsStore();
        questions = loadQuestionsStore();
        stats.errors.forEach((e) => pushLog(`SPLIT ERROR: ${e}`));
        queuePipeline("split", "curriculum", `${stats.courses}c/${stats.topics}t/${stats.lessons}l/${stats.questions}q`);
        renderAll();
        setStatus(`Split: ${stats.courses}c, ${stats.topics}t, ${stats.lessons}l, ${stats.questions}q`);
    } else if (ch === "F") {
        const res = formatAll();
        res.errors.forEach((e) => pushLog(`FMT ERROR: ${e}`));
        if (res.formatted > 0) queuePipeline("format", "curriculum", `${res.formatted} file(s)`);
        setStatus(`Formatted ${res.formatted} file(s), ${res.unchanged} unchanged`);
    } else if (ch === "X") openOrphansView();
    else if (ch === "V") openValidatorView();
    else if (ch === "D") void runSync();
    else if (ch === "G") void runGit();
    else if (ch === "W") void openDiffView();
    else if (ch === "L") {
        viewMode = "log";
        logScroll = Math.max(0, activityLog.length - 10);
        renderAll();
    } else if (ch === "T") {
        const names = Object.keys(THEMES) as ThemeName[];
        settings.theme = names[(names.indexOf(settings.theme) + 1) % names.length];
        saveSettings(settings);
        applyTheme();
        setStatus(`Theme: ${settings.theme}`);
    } else if (ch === ",") openSettingsEditor();
    else if (ch === "?") {
        viewMode = "help";
        helpScroll = 0;
        renderAll();
    }
});

screen.on("resize", () => renderAll());
renderAll();
