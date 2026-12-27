#!/usr/bin/env bun
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { render, Box, Text, useInput, useApp, useStdin } from "ink";
import { spawnSync, spawn } from "child_process";
import { existsSync, writeFileSync, mkdirSync, unlinkSync, readFileSync } from "fs";
import { basename, dirname, join, relative, extname } from "path";

import {
    CONTENT_DIR,
    FileNode,
    buildTree,
    readJson5,
    writeJson5,
    humaniseSlug,
    slugify,
    uniqueSlug,
    deletePath,
    splitTopicIndex,
    splitCourseIndex,
    addQuestionTemplate,
    registerLessonInTopicIndex,
    registerTopicInCourseIndex,
    QUESTION_TYPES,
    QuestionType,
} from "./editor/lib/content";
import { gitCommitAndPush, gitPull } from "./editor/lib/git";
import { generateWithAI } from "./editor/lib/ai";

// ────────────────────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────────────────────

type Modal =
    | { type: "none" }
    | { type: "confirm"; title: string; message: string; onConfirm: () => void }
    | { type: "prompt"; title: string; label: string; initial: string; onSubmit: (v: string) => void }
    | { type: "menu"; title: string; items: { label: string; action: () => void }[] }
    | { type: "info"; title: string; body: string }
    | { type: "ai-loading"; parentPath: string }
    | { type: "ai-preview"; parentPath: string; data: any };

// ────────────────────────────────────────────────────────────────────────────
// Utilities
// ────────────────────────────────────────────────────────────────────────────

const syncScript = process.env.SYNC_SCRIPT ?? "sync-content";

function externalEditor(
    filePath: string,
    setRawMode: (v: boolean) => void,
): number {
    const editor = process.env.EDITOR || process.env.VISUAL || "nano";
    setRawMode(false);
    process.stdout.write("\x1b[2J\x1b[H");
    const res = spawnSync(editor, [filePath], { stdio: "inherit" });
    setRawMode(true);
    process.stdout.write("\x1b[2J\x1b[H");
    return res.status ?? 1;
}

function promptWithEditor(
    initial: string,
    setRawMode: (v: boolean) => void,
): string {
    const tmp = `/tmp/nanostudy-${Date.now()}.md`;
    writeFileSync(tmp, initial);
    externalEditor(tmp, setRawMode);
    const content = readFileSync(tmp, "utf-8");
    unlinkSync(tmp);
    return content;
}

// ────────────────────────────────────────────────────────────────────────────
// Modal components
// ────────────────────────────────────────────────────────────────────────────

function PromptModal({
    title,
    label,
    initial,
    onSubmit,
    onCancel,
}: {
    title: string;
    label: string;
    initial: string;
    onSubmit: (v: string) => void;
    onCancel: () => void;
}) {
    const [value, setValue] = useState(initial ?? "");
    const [cursor, setCursor] = useState((initial ?? "").length);

    useInput((input, key) => {
        if (key.return) return onSubmit(value);
        if (key.escape) return onCancel();
        if (key.backspace || key.delete) {
            if (cursor > 0) {
                setValue((v) => v.slice(0, cursor - 1) + v.slice(cursor));
                setCursor((c) => c - 1);
            }
            return;
        }
        if (key.leftArrow) return setCursor((c) => Math.max(0, c - 1));
        if (key.rightArrow) return setCursor((c) => Math.min(value.length, c + 1));
        if (input && !key.ctrl && !key.meta) {
            setValue((v) => v.slice(0, cursor) + input + v.slice(cursor));
            setCursor((c) => c + input.length);
        }
    });

    const before = value.slice(0, cursor);
    const after = value.slice(cursor);

    return (
        <Box flexDirection="column" borderStyle="round" borderColor="cyan" paddingX={2} paddingY={1}>
            <Text bold color="cyan">{title}</Text>
            <Box marginTop={1}>
                <Text>{label}: </Text>
                <Text color="cyan">{before}</Text>
                <Text inverse> </Text>
                <Text color="cyan">{after}</Text>
            </Box>
            <Box marginTop={1}>
                <Text dimColor>⏎ submit  esc cancel</Text>
            </Box>
        </Box>
    );
}

function ConfirmModal({
    title,
    message,
    onConfirm,
    onCancel,
}: {
    title: string;
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    useInput((input, key) => {
        if (input === "y" || input === "Y" || key.return) return onConfirm();
        if (input === "n" || input === "N" || key.escape) return onCancel();
    });
    return (
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingX={2} paddingY={1}>
            <Text bold color="yellow">{title}</Text>
            <Box marginTop={1}><Text>{message}</Text></Box>
            <Box marginTop={1}><Text dimColor>y / ⏎ confirm   n / esc cancel</Text></Box>
        </Box>
    );
}

function MenuModal({
    title,
    items,
    onCancel,
}: {
    title: string;
    items: { label: string; action: () => void }[];
    onCancel: () => void;
}) {
    const [idx, setIdx] = useState(0);
    useInput((_input, key) => {
        if (key.upArrow) setIdx((i) => Math.max(0, i - 1));
        else if (key.downArrow) setIdx((i) => Math.min(items.length - 1, i + 1));
        else if (key.return) items[idx]?.action();
        else if (key.escape) onCancel();
    });
    return (
        <Box flexDirection="column" borderStyle="round" borderColor="cyan" paddingX={2} paddingY={1}>
            <Text bold color="cyan">{title}</Text>
            <Box marginTop={1} flexDirection="column">
                {items.map((it, i) => (
                    <Text key={i} inverse={i === idx}>
                        {i === idx ? "▸ " : "  "}
                        {it.label}
                    </Text>
                ))}
            </Box>
        </Box>
    );
}

function InfoModal({ title, body, onCancel }: { title: string; body: string; onCancel: () => void }) {
    useInput((_i, key) => {
        if (key.escape || key.return) onCancel();
    });
    return (
        <Box flexDirection="column" borderStyle="round" borderColor="green" paddingX={2} paddingY={1}>
            <Text bold color="green">{title}</Text>
            <Box marginTop={1}><Text>{body}</Text></Box>
            <Box marginTop={1}><Text dimColor>esc / ⏎ close</Text></Box>
        </Box>
    );
}

// ────────────────────────────────────────────────────────────────────────────
// Main App
// ────────────────────────────────────────────────────────────────────────────

function App() {
    const { exit } = useApp();
    const { setRawMode } = useStdin();

    const [cursor, setCursor] = useState(0);
    const [scrollStart, setScrollStart] = useState(0);
    const [expanded, setExpanded] = useState<Set<string>>(() => new Set([CONTENT_DIR]));
    const [tree, setTree] = useState<FileNode[]>([]);
    const [modal, setModal] = useState<Modal>({ type: "none" });
    const [status, setStatus] = useState("Ready");
    const [dbStatus, setDbStatus] = useState<"idle" | "syncing" | "ok" | "error">("idle");
    const [aiBusy, setAiBusy] = useState(false);

    const rows = process.stdout.rows ?? 30;
    const cols = process.stdout.columns ?? 100;
    const visibleHeight = Math.max(8, rows - 14);

    const refresh = useCallback(() => setTree(buildTree(CONTENT_DIR)), []);

    useEffect(() => {
        refresh();
        gitPull().then(refresh).catch(() => {});
    }, [refresh]);

    const flat = useMemo(() => {
        const out: { node: FileNode; depth: number }[] = [];
        const walk = (nodes: FileNode[], depth: number) => {
            for (const n of nodes) {
                out.push({ node: n, depth });
                if (n.type === "dir" && expanded.has(n.path) && n.children) {
                    walk(n.children, depth + 1);
                }
            }
        };
        walk(tree, 0);
        return out;
    }, [tree, expanded]);

    useEffect(() => {
        if (cursor >= flat.length) setCursor(Math.max(0, flat.length - 1));
    }, [flat.length, cursor]);

    useEffect(() => {
        if (cursor < scrollStart) setScrollStart(cursor);
        else if (cursor >= scrollStart + visibleHeight) setScrollStart(cursor - visibleHeight + 1);
    }, [cursor, scrollStart, visibleHeight]);

    const current = flat[cursor];
    const currentPath = current?.node.path ?? CONTENT_DIR;
    const currentIsDir = current?.node.type === "dir";
    const currentDir = currentIsDir ? currentPath : dirname(currentPath);
    const currentDepth = current ? relative(CONTENT_DIR, currentIsDir ? currentPath : currentDir).split("/").filter(Boolean).length : 0;

    // ── Auto-save pipeline ────────────────────────────────────────────────
    let pendingSync: ReturnType<typeof setTimeout> | null = null;
    const doSave = useCallback(
        (commitMsg: string) => {
            setStatus("Committing…");
            (async () => {
                try {
                    await gitCommitAndPush(commitMsg);
                    setStatus("Queuing sync…");
                    if (pendingSync) clearTimeout(pendingSync);
                    pendingSync = setTimeout(() => {
                        setDbStatus("syncing");
                        const proc = spawn("bun", ["run", syncScript], {
                            cwd: process.cwd(),
                            stdio: ["ignore", "pipe", "pipe"],
                        });
                        let err = "";
                        proc.stderr?.on("data", (d) => (err += d.toString()));
                        proc.on("close", (code) => {
                            if (code === 0) {
                                setDbStatus("ok");
                                setStatus(`Synced ✓ ${new Date().toLocaleTimeString()}`);
                            } else {
                                setDbStatus("error");
                                setStatus("Sync failed");
                                if (err) console.error(err);
                            }
                        });
                        pendingSync = null;
                    }, 500);
                } catch (e) {
                    setStatus("Error: " + (e as Error).message);
                }
            })();
        },
        [],
    );

    const openInEditor = useCallback(
        (filePath: string) => {
            const code = externalEditor(filePath, setRawMode);
            refresh();
            if (code === 0) doSave(`Edit ${relative(process.cwd(), filePath)}`);
            else setStatus("Editor cancelled");
        },
        [refresh, doSave, setRawMode],
    );

    const closeModal = useCallback(() => setModal({ type: "none" }), []);

    // ── Creation flows ────────────────────────────────────────────────────
    const createCourse = useCallback(() => {
        setModal({
            type: "prompt",
            title: "New course",
            label: "Title",
            initial: "",
            onSubmit: (title) => {
                const slug = uniqueSlug(CONTENT_DIR, slugify(title));
                const dir = join(CONTENT_DIR, slug);
                mkdirSync(dir, { recursive: true });
                writeJson5(join(dir, "index.json5"), {
                    id: slug,
                    title: humaniseSlug(slug),
                    topics: [],
                    questions: [],
                });
                refresh();
                setExpanded((p) => new Set([...p, dir]));
                closeModal();
                doSave(`Create course: ${slug}`);
                setTimeout(() => openInEditor(join(dir, "index.json5")), 100);
            },
        });
    }, [refresh, closeModal, doSave, openInEditor]);

    const createTopic = useCallback(
        (courseDir: string) => {
            setModal({
                type: "prompt",
                title: "New topic",
                label: "Title",
                initial: "",
                onSubmit: (title) => {
                    const slug = uniqueSlug(courseDir, slugify(title));
                    const dir = join(courseDir, slug);
                    mkdirSync(dir, { recursive: true });
                    writeJson5(join(dir, "index.json5"), {
                        topic_id: slug,
                        title: humaniseSlug(slug),
                        lessons: [],
                        questions: [],
                    });
                    registerTopicInCourseIndex(courseDir, slug);
                    refresh();
                    setExpanded((p) => new Set([...p, dir]));
                    closeModal();
                    doSave(`Create topic: ${slug}`);
                    setTimeout(() => openInEditor(join(dir, "index.json5")), 100);
                },
            });
        },
        [refresh, closeModal, doSave, openInEditor],
    );

    const createLesson = useCallback(
        (topicDir: string) => {
            setModal({
                type: "prompt",
                title: "New lesson",
                label: "Title",
                initial: "",
                onSubmit: (title) => {
                    const slug = uniqueSlug(topicDir, slugify(title));
                    const filePath = join(topicDir, `${slug}.json5`);
                    writeJson5(filePath, {
                        title: humaniseSlug(slug),
                        read_content: "",
                        questions: [],
                    });
                    registerLessonInTopicIndex(topicDir, slug);
                    refresh();
                    setExpanded((p) => new Set([...p, topicDir]));
                    closeModal();
                    doSave(`Create lesson: ${slug}`);
                    setTimeout(() => openInEditor(filePath), 100);
                },
            });
        },
        [refresh, closeModal, doSave, openInEditor],
    );

    const addQuestion = useCallback(
        (lessonPath: string) => {
            setModal({
                type: "menu",
                title: "Add question template",
                items: QUESTION_TYPES.map((t) => ({
                    label: t,
                    action: () => {
                        try {
                            addQuestionTemplate(lessonPath, t as QuestionType);
                            refresh();
                            closeModal();
                            doSave(`Add ${t} question to ${basename(lessonPath)}`);
                            setTimeout(() => openInEditor(lessonPath), 100);
                        } catch (e) {
                            setModal({ type: "info", title: "Error", body: (e as Error).message });
                        }
                    },
                })),
            });
        },
        [refresh, closeModal, doSave, openInEditor],
    );

    // ── AI generation ─────────────────────────────────────────────────────
    const aiCreateTopic = useCallback(
        (courseDir: string) => {
            const spec = promptWithEditor(
                "Paste the specification here. Save and close when done.",
                setRawMode,
            );
            if (!spec.trim()) return setStatus("AI cancelled");
            refresh();
            setModal({ type: "ai-loading", parentPath: courseDir });
            setAiBusy(true);
            generateWithAI(spec)
                .then((data) => {
                    setAiBusy(false);
                    setModal({ type: "ai-preview", parentPath: courseDir, data });
                })
                .catch((e) => {
                    setAiBusy(false);
                    setModal({
                        type: "info",
                        title: "AI error",
                        body: String((e as Error).message ?? e),
                    });
                });
        },
        [refresh, setRawMode],
    );

    const acceptAITopic = useCallback(
        (courseDir: string, data: any) => {
            const topicId = slugify(data.topic_id ?? data.title ?? "ai-topic");
            const topicDir = join(courseDir, topicId);
            if (existsSync(topicDir)) return setModal({ type: "info", title: "Exists", body: `Topic "${topicId}" already exists.` });
            mkdirSync(topicDir, { recursive: true });

            const lessonIds: string[] = [];
            for (const l of data.lessons ?? []) {
                const lid = slugify(l.id ?? l.title ?? `lesson-${lessonIds.length + 1}`);
                const filePath = join(topicDir, `${lid}.json5`);
                const { id: _id, ...rest } = l;
                writeJson5(filePath, rest);
                lessonIds.push(lid);
            }

            const { lessons: _l, ...topicRest } = data;
            writeJson5(join(topicDir, "index.json5"), {
                ...topicRest,
                topic_id: topicId,
                lessons: lessonIds,
            });
            registerTopicInCourseIndex(courseDir, topicId);
            refresh();
            setExpanded((p) => new Set([...p, topicDir]));
            closeModal();
            doSave(`AI: create topic ${topicId}`);
        },
        [refresh, closeModal, doSave],
    );

    const editAIJson = useCallback(
        (courseDir: string, data: any) => {
            const tmp = `/tmp/nanostudy-ai-${Date.now()}.json5`;
            writeFileSync(tmp, JSON.stringify(data, null, 4));
            externalEditor(tmp, setRawMode);
            try {
                const edited = JSON.parse(readFileSync(tmp, "utf-8"));
                unlinkSync(tmp);
                setModal({ type: "ai-preview", parentPath: courseDir, data: edited });
            } catch (e) {
                unlinkSync(tmp);
                setModal({ type: "info", title: "Parse error", body: String(e) });
            }
        },
        [setRawMode],
    );

    // ── Split index ───────────────────────────────────────────────────────
    const splitIndex = useCallback(() => {
        if (!currentIsDir) return setStatus("Select a directory to split");
        const dep = currentDepth;
        let n = 0;
        if (dep === 1) n = splitCourseIndex(currentPath);
        else if (dep === 2) n = splitTopicIndex(currentPath);
        else return setModal({ type: "info", title: "Split", body: "Split works on course or topic directories." });

        if (n === 0) {
            setModal({ type: "info", title: "Split", body: "Nothing to split — index has no inline entries." });
        } else {
            refresh();
            doSave(`Split ${n} entries in ${basename(currentPath)}`);
            setModal({
                type: "info",
                title: "Split complete",
                body: `Extracted ${n} inline entries into separate files.`,
            });
        }
    }, [currentIsDir, currentDepth, currentPath, refresh, doSave]);

    // ── Delete ────────────────────────────────────────────────────────────
    const confirmDelete = useCallback(() => {
        if (!current) return;
        setModal({
            type: "confirm",
            title: "Delete",
            message: `Delete ${current.node.name}? This cannot be undone (but git can recover).`,
            onConfirm: () => {
                const p = current.node.path;
                deletePath(p);
                refresh();
                closeModal();
                doSave(`Delete ${relative(process.cwd(), p)}`);
            },
        });
    }, [current, refresh, closeModal, doSave]);

    // ── Rename ────────────────────────────────────────────────────────────
    const confirmRename = useCallback(() => {
        if (!current) return;
        const oldName = currentIsDir ? current.node.name : basename(current.node.name, ".json5");
        setModal({
            type: "prompt",
            title: "Rename",
            label: "New name",
            initial: oldName,
            onSubmit: (newNameRaw) => {
                const newName = slugify(newNameRaw);
                if (!newName || newName === oldName) return closeModal();
                const parent = currentIsDir ? dirname(current.node.path) : dirname(current.node.path);
                const newPath = currentIsDir ? join(parent, newName) : join(parent, `${newName}.json5`);
                if (existsSync(newPath)) {
                    setModal({ type: "info", title: "Exists", body: `${newName} already exists.` });
                    return;
                }
                const oldPath = current.node.path;
                // Use mv via spawn
                spawnSync("mv", [oldPath, newPath]);
                refresh();
                closeModal();
                doSave(`Rename ${basename(oldPath)} → ${newName}`);
            },
        });
    }, [current, currentIsDir, refresh, closeModal, doSave]);

    // ── New-anywhere menu ─────────────────────────────────────────────────
    const handleNew = useCallback(() => {
        const items: { label: string; action: () => void }[] = [];

        if (currentPath === CONTENT_DIR) {
            items.push({ label: "New course (at root)", action: createCourse });
        } else if (currentDepth === 1) {
            items.push({ label: "New topic here", action: () => createTopic(currentIsDir ? currentPath : currentDir) });
        } else if (currentDepth === 2) {
            items.push({ label: "New lesson here", action: () => createLesson(currentIsDir ? currentPath : currentDir) });
        }

        if (currentIsDir && currentDepth >= 1) {
            items.push({ label: "New topic here", action: () => createTopic(currentPath) });
        }
        if (currentIsDir && currentDepth >= 2) {
            items.push({ label: "New lesson here", action: () => createLesson(currentPath) });
        }
        if (!currentIsDir && extname(currentPath) === ".json5") {
            items.push({ label: "Add question template…", action: () => addQuestion(currentPath) });
        }

        if (items.length === 0) items.push({ label: "(no actions available here)", action: closeModal });
        setModal({ type: "menu", title: "Create", items });
    }, [currentPath, currentIsDir, currentDepth, currentDir, createCourse, createTopic, createLesson, addQuestion, closeModal]);

    // ── Input ─────────────────────────────────────────────────────────────
    useInput((input, key) => {
        if (modal.type !== "none") return;

        if (input === "q" || (key.ctrl && input === "c")) {
            exit();
            return;
        }
        if (input === "r") {
            refresh();
            setStatus("Refreshed");
            return;
        }
        if (input === "g") {
            doSave("Manual sync");
            return;
        }
        if (input === "n") {
            handleNew();
            return;
        }
        if (input === "d") {
            confirmDelete();
            return;
        }
        if (input === "R") {
            confirmRename();
            return;
        }
        if (input === "s") {
            splitIndex();
            return;
        }
        if (input === "a") {
            const target = currentIsDir && currentDepth === 1 ? currentPath : currentDepth >= 1 ? (currentIsDir ? currentPath : currentDir) : null;
            if (!target) return setModal({ type: "info", title: "AI", body: "Select a course directory first." });
            aiCreateTopic(target);
            return;
        }
        if (input === "e" || key.return) {
            if (!current) return;
            if (currentIsDir) {
                setExpanded((p) => {
                    const next = new Set(p);
                    if (next.has(currentPath)) next.delete(currentPath);
                    else next.add(currentPath);
                    return next;
                });
            } else {
                openInEditor(currentPath);
            }
            return;
        }
        if (key.upArrow) {
            setCursor((c) => Math.max(0, c - 1));
            return;
        }
        if (key.downArrow) {
            setCursor((c) => Math.min(flat.length - 1, c + 1));
            return;
        }
        if (key.leftArrow) {
            if (current?.node.type === "dir" && expanded.has(currentPath)) {
                setExpanded((p) => {
                    const next = new Set(p);
                    next.delete(currentPath);
                    return next;
                });
            } else {
                for (let i = cursor - 1; i >= 0; i--) {
                    if (flat[i].depth === (current?.depth ?? 0) - 1) {
                        setCursor(i);
                        break;
                    }
                }
            }
            return;
        }
        if (key.rightArrow) {
            if (current?.node.type === "dir") {
                if (!expanded.has(currentPath)) {
                    setExpanded((p) => new Set([...p, currentPath]));
                } else if (cursor + 1 < flat.length && flat[cursor + 1].depth > (current?.depth ?? 0)) {
                    setCursor((c) => c + 1);
                }
            }
            return;
        }
    });

    // ── Preview data ──────────────────────────────────────────────────────
    const preview = useMemo(() => {
        if (!current) return null;
        if (current.node.type === "dir") {
            return { kind: "dir" as const, entries: current.node.children?.length ?? 0 };
        }
        try {
            const data = readJson5(currentPath);
            return {
                kind: "file" as const,
                title: data.title ?? data.topic_id ?? data.id ?? "(untitled)",
                questions: Array.isArray(data.questions) ? data.questions.length : undefined,
                lessons: Array.isArray(data.lessons) ? data.lessons.length : undefined,
                topics: Array.isArray(data.topics) ? data.topics.length : undefined,
                prereqs: Array.isArray(data.prerequisites) ? data.prerequisites.length : undefined,
            };
        } catch {
            return { kind: "file" as const, title: "(parse error)" };
        }
    }, [current, currentPath]);

    // ── Render ────────────────────────────────────────────────────────────
    const visible = flat.slice(scrollStart, scrollStart + visibleHeight);

    const dbColor = dbStatus === "ok" ? "green" : dbStatus === "error" ? "red" : dbStatus === "syncing" ? "yellow" : "gray";
    const dbLabel =
        dbStatus === "ok" ? "✓ synced" :
        dbStatus === "error" ? "✗ sync error" :
        dbStatus === "syncing" ? "⟳ syncing" : "… idle";

    return (
        <Box flexDirection="column" height={rows}>
            {/* Header */}
            <Box borderStyle="round" borderColor="cyan" paddingX={1}>
                <Text bold color="cyan">📚 Nanostudy Editor</Text>
                <Text dimColor>  {CONTENT_DIR}</Text>
                <Box flexGrow={1} />
                <Text color={dbColor}>{dbLabel}</Text>
                <Text dimColor>  {status}</Text>
            </Box>

            {/* Body */}
            <Box flexGrow={1} flexDirection="row">
                {/* Tree */}
                <Box width="45%" flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1}>
                    <Text bold dimColor>FILES</Text>
                    {visible.map((item, i) => {
                        const actualIdx = scrollStart + i;
                        const isSel = actualIdx === cursor;
                        const isExp = expanded.has(item.node.path);
                        const prefix = "  ".repeat(item.depth);
                        const icon = item.node.type === "dir" ? (isExp ? "▼" : "▶") : "·";
                        const display = item.node.type === "file"
                            ? item.node.name.replace(/\.json5$/, "")
                            : item.node.name;
                        return (
                            <Text key={item.node.path} inverse={isSel}>
                                {prefix}{icon} {display}
                            </Text>
                        );
                    })}
                    {flat.length > visible.length && (
                        <Box marginTop={0}>
                            <Text dimColor>
                                {scrollStart + 1}–{Math.min(scrollStart + visible.length, flat.length)} of {flat.length}
                            </Text>
                        </Box>
                    )}
                </Box>

                {/* Preview */}
                <Box flexGrow={1} flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1}>
                    <Text bold dimColor>PREVIEW</Text>
                    {preview && preview.kind === "dir" && (
                        <Box flexDirection="column" marginTop={1}>
                            <Text bold color="cyan">{current?.node.name}/</Text>
                            <Text dimColor>{preview.entries} entries</Text>
                        </Box>
                    )}
                    {preview && preview.kind === "file" && (
                        <Box flexDirection="column" marginTop={1}>
                            <Text bold color="cyan">{current?.node.name}</Text>
                            {"title" in preview && preview.title && <Text>Title: {preview.title}</Text>}
                            {"questions" in preview && preview.questions !== undefined && <Text>Questions: {preview.questions}</Text>}
                            {"lessons" in preview && preview.lessons !== undefined && <Text>Lessons: {preview.lessons}</Text>}
                            {"topics" in preview && preview.topics !== undefined && <Text>Topics: {preview.topics}</Text>}
                            {"prereqs" in preview && preview.prereqs !== undefined && <Text>Prerequisites: {preview.prereqs}</Text>}
                        </Box>
                    )}
                    {!current && <Text dimColor>Empty</Text>}
                </Box>
            </Box>

            {/* Footer */}
            <Box borderStyle="round" borderColor="gray" paddingX={1}>
                <Text dimColor>
                    ↑↓ nav · ⏎ open · n new · d delete · R rename · s split · a AI · g sync · r refresh · q quit
                </Text>
            </Box>

            {/* Modal overlay */}
            {modal.type === "prompt" && (
                <Box position="absolute" marginTop={Math.floor(rows / 2) - 4} marginLeft={Math.floor(cols / 2) - 30}>
                    <PromptModal
                        title={modal.title}
                        label={modal.label}
                        initial={modal.initial}
                        onSubmit={modal.onSubmit}
                        onCancel={closeModal}
                    />
                </Box>
            )}
            {modal.type === "confirm" && (
                <Box position="absolute" marginTop={Math.floor(rows / 2) - 3} marginLeft={Math.floor(cols / 2) - 25}>
                    <ConfirmModal
                        title={modal.title}
                        message={modal.message}
                        onConfirm={modal.onConfirm}
                        onCancel={closeModal}
                    />
                </Box>
            )}
            {modal.type === "menu" && (
                <Box position="absolute" marginTop={Math.floor(rows / 2) - 6} marginLeft={Math.floor(cols / 2) - 25}>
                    <MenuModal title={modal.title} items={modal.items} onCancel={closeModal} />
                </Box>
            )}
            {modal.type === "info" && (
                <Box position="absolute" marginTop={Math.floor(rows / 2) - 3} marginLeft={Math.floor(cols / 2) - 25}>
                    <InfoModal title={modal.title} body={modal.body} onCancel={closeModal} />
                </Box>
            )}
            {modal.type === "ai-loading" && (
                <Box position="absolute" marginTop={Math.floor(rows / 2) - 2} marginLeft={Math.floor(cols / 2) - 15}>
                    <Box borderStyle="round" borderColor="magenta" paddingX={2} paddingY={1}>
                        <Text color="magenta">⟳ Generating content with AI…</Text>
                    </Box>
                </Box>
            )}
            {modal.type === "ai-preview" && (
                <Box position="absolute" marginTop={Math.floor(rows / 2) - 6} marginLeft={Math.floor(cols / 2) - 30}>
                    <MenuModal
                        title={`AI: ${modal.data.title ?? "untitled"} (${modal.data.lessons?.length ?? 0} lessons)`}
                        items={[
                            { label: "✓ Accept and write files", action: () => acceptAITopic(modal.parentPath, modal.data) },
                            { label: "✎ Edit JSON before saving", action: () => editAIJson(modal.parentPath, modal.data) },
                            { label: "✗ Cancel", action: closeModal },
                        ]}
                        onCancel={closeModal}
                    />
                </Box>
            )}
        </Box>
    );
}

// ────────────────────────────────────────────────────────────────────────────
// Entry
// ────────────────────────────────────────────────────────────────────────────

render(<App />);
