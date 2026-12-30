#!/usr/bin/env bun
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Text, render, useApp, useInput, useStdin } from "ink";
import { spawn, spawnSync } from "child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "fs";
import { basename, dirname, extname, join, relative } from "path";

import type {
    FileNode,
    QuestionType} from "./editor/lib/content";
import {
    CONTENT_DIR,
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
    QUESTION_TYPES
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
    process.stdout.write("\x1B[2J\x1B[H");
    const res = spawnSync(editor, [filePath], { stdio: "inherit" });
    setRawMode(true);
    process.stdout.write("\x1B[2J\x1B[H");
    return res.status ?? 1;
}

function promptWithEditor(
    initial: string,
    setRawMode: (v: boolean) => void,
): string {
    const tmp = `/tmp/nanostudy-${Date.now()}.md`;
    writeFileSync(tmp, initial);
    externalEditor(tmp, setRawMode);
    const content = readFileSync(tmp, "utf8");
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
    const [value, setValue] = useState(initial ?? ""),
     [cursor, setCursor] = useState((initial ?? "").length);

    useInput((input, key) => {
        if (key.return) { onSubmit(value);; return;}
        if (key.escape) { onCancel();; return;}
        if (key.backspace || key.delete) {
            if (cursor > 0) {
                setValue((v) => v.slice(0, cursor - 1) + v.slice(cursor));
                setCursor((c) => c - 1);
            }
            return;
        }
        if (key.leftArrow) { setCursor((c) => Math.max(0, c - 1));; return;}
        if (key.rightArrow) { setCursor((c) => Math.min(value.length, c + 1));; return;}
        if (input && !key.ctrl && !key.meta) {
            setValue((v) => v.slice(0, cursor) + input + v.slice(cursor));
            setCursor((c) => c + input.length);
        }
    });

    const before = value.slice(0, cursor),
     after = value.slice(cursor);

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
        if (input === "y" || input === "Y" || key.return) { onConfirm();; return;}
        if (input === "n" || input === "N" || key.escape) { onCancel();; return;}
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
        if (key.upArrow) {setIdx((i) => Math.max(0, i - 1));}
        else if (key.downArrow) {setIdx((i) => Math.min(items.length - 1, i + 1));}
        else if (key.return) {items[idx]?.action();}
        else if (key.escape) {onCancel();}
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
        if (key.escape || key.return) {onCancel();}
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
    const { exit } = useApp(),
     { setRawMode } = useStdin(),

     [cursor, setCursor] = useState(0),
     [scrollStart, setScrollStart] = useState(0),
     [expanded, setExpanded] = useState<Set<string>>(() => new Set([CONTENT_DIR])),
     [tree, setTree] = useState<FileNode[]>([]),
     [modal, setModal] = useState<Modal>({ type: "none" }),
     [status, setStatus] = useState("Ready"),
     [dbStatus, setDbStatus] = useState<"idle" | "syncing" | "ok" | "error">("idle"),
     [aiBusy, setAiBusy] = useState(false),

     rows = process.stdout.rows ?? 30,
     cols = process.stdout.columns ?? 100,
     visibleHeight = Math.max(8, rows - 14),

     refresh = useCallback(() =>{  setTree(buildTree(CONTENT_DIR)); }, []);

    useEffect(() => {
        refresh();
        gitPull().then(refresh).catch(() => {});
    }, [refresh]);

    const flat = useMemo(() => {
        const out: { node: FileNode; depth: number }[] = [],
         walk = (nodes: FileNode[], depth: number) => {
            for (const n of nodes) {
                out.push({ depth, node: n });
                if (n.type === "dir" && expanded.has(n.path) && n.children) {
                    walk(n.children, depth + 1);
                }
            }
        };
        walk(tree, 0);
        return out;
    }, [tree, expanded]);

    useEffect(() => {
        if (cursor >= flat.length) {setCursor(Math.max(0, flat.length - 1));}
    }, [flat.length, cursor]);

    useEffect(() => {
        if (cursor < scrollStart) {setScrollStart(cursor);}
        else if (cursor >= scrollStart + visibleHeight) {setScrollStart(cursor - visibleHeight + 1);}
    }, [cursor, scrollStart, visibleHeight]);

    const current = flat[cursor],
     currentPath = current?.node.path ?? CONTENT_DIR,
     currentIsDir = current?.node.type === "dir",
     currentDir = currentIsDir ? currentPath : dirname(currentPath),
     currentDepth = current ? relative(CONTENT_DIR, currentIsDir ? currentPath : currentDir).split("/").filter(Boolean).length : 0;

    // ── Auto-save pipeline ────────────────────────────────────────────────
    let pendingSync: ReturnType<typeof setTimeout> | null = null;
    const doSave = useCallback(
        (commitMsg: string) => {
            setStatus("Committing…");
            (async () => {
                try {
                    await gitCommitAndPush(commitMsg);
                    setStatus("Queuing sync…");
                    if (pendingSync) {clearTimeout(pendingSync);}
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
                                if (err) {console.error(err);}
                            }
                        });
                        pendingSync = null;
                    }, 500);
                } catch (error) {
                    setStatus("Error: " + (error as Error).message);
                }
            })();
        },
        [],
    ),

     openInEditor = useCallback(
        (filePath: string) => {
            const code = externalEditor(filePath, setRawMode);
            refresh();
            if (code === 0) {doSave(`Edit ${relative(process.cwd(), filePath)}`);}
            else {setStatus("Editor cancelled");}
        },
        [refresh, doSave, setRawMode],
    ),

     closeModal = useCallback(() =>{  setModal({ type: "none" }); }, []),

    // ── Creation flows ────────────────────────────────────────────────────
     createCourse = useCallback(() => {
        setModal({
            initial: "",
            label: "Title",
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
                setTimeout(() =>{  openInEditor(join(dir, "index.json5")); }, 100);
            },
            title: "New course",
            type: "prompt",
        });
    }, [refresh, closeModal, doSave, openInEditor]),

     createTopic = useCallback(
        (courseDir: string) => {
            setModal({
                initial: "",
                label: "Title",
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
                    setTimeout(() =>{  openInEditor(join(dir, "index.json5")); }, 100);
                },
                title: "New topic",
                type: "prompt",
            });
        },
        [refresh, closeModal, doSave, openInEditor],
    ),

     createLesson = useCallback(
        (topicDir: string) => {
            setModal({
                initial: "",
                label: "Title",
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
                    setTimeout(() =>{  openInEditor(filePath); }, 100);
                },
                title: "New lesson",
                type: "prompt",
            });
        },
        [refresh, closeModal, doSave, openInEditor],
    ),

     addQuestion = useCallback(
        (lessonPath: string) => {
            setModal({
                items: QUESTION_TYPES.map((t) => ({
                    label: t,
                    action: () => {
                        try {
                            addQuestionTemplate(lessonPath, t);
                            refresh();
                            closeModal();
                            doSave(`Add ${t} question to ${basename(lessonPath)}`);
                            setTimeout(() =>{  openInEditor(lessonPath); }, 100);
                        } catch (e) {
                            setModal({ type: "info", title: "Error", body: (e as Error).message });
                        }
                    },
                })),
                title: "Add question template",
                type: "menu",
            });
        },
        [refresh, closeModal, doSave, openInEditor],
    ),

    // ── AI generation ─────────────────────────────────────────────────────
     aiCreateTopic = useCallback(
        (courseDir: string) => {
            const spec = promptWithEditor(
                "Paste the specification here. Save and close when done.",
                setRawMode,
            );
            if (!spec.trim()) { setStatus("AI cancelled");; return;}
            refresh();
            setModal({ parentPath: courseDir, type: "ai-loading" });
            setAiBusy(true);
            generateWithAI(spec)
                .then((data) => {
                    setAiBusy(false);
                    setModal({ data, parentPath: courseDir, type: "ai-preview" });
                })
                .catch((error) => {
                    setAiBusy(false);
                    setModal({
                        type: "info",
                        title: "AI error",
                        body: String((error as Error).message ?? error),
                    });
                });
        },
        [refresh, setRawMode],
    ),

     acceptAITopic = useCallback(
        (courseDir: string, data: any) => {
            const topicId = slugify(data.topic_id ?? data.title ?? "ai-topic"),
             topicDir = join(courseDir, topicId);
            if (existsSync(topicDir)) { setModal({ type: "info", title: "Exists", body: `Topic "${topicId}" already exists.` });; return;}
            mkdirSync(topicDir, { recursive: true });

            const lessonIds: string[] = [];
            for (const l of data.lessons ?? []) {
                const lid = slugify(l.id ?? l.title ?? `lesson-${lessonIds.length + 1}`),
                 filePath = join(topicDir, `${lid}.json5`),
                 { id: _id, ...rest } = l;
                writeJson5(filePath, rest);
                lessonIds.push(lid);
            }

            const { lessons: _l, ...topicRest } = data;
            writeJson5(join(topicDir, "index.json5"), {
                ...topicRest,
                lessons: lessonIds,
                topic_id: topicId,
            });
            registerTopicInCourseIndex(courseDir, topicId);
            refresh();
            setExpanded((p) => new Set([...p, topicDir]));
            closeModal();
            doSave(`AI: create topic ${topicId}`);
        },
        [refresh, closeModal, doSave],
    ),

     editAIJson = useCallback(
        (courseDir: string, data: any) => {
            const tmp = `/tmp/nanostudy-ai-${Date.now()}.json5`;
            writeFileSync(tmp, JSON.stringify(data, null, 4));
            externalEditor(tmp, setRawMode);
            try {
                const edited = JSON.parse(readFileSync(tmp, "utf8"));
                unlinkSync(tmp);
                setModal({ data: edited, parentPath: courseDir, type: "ai-preview" });
            } catch (error) {
                unlinkSync(tmp);
                setModal({ type: "info", title: "Parse error", body: String(error) });
            }
        },
        [setRawMode],
    ),

    // ── Split index ───────────────────────────────────────────────────────
     splitIndex = useCallback(() => {
        if (!currentIsDir) { setStatus("Select a directory to split");; return;}
        const dep = currentDepth;
        let n = 0;
        if (dep === 1) {n = splitCourseIndex(currentPath);}
        else if (dep === 2) {n = splitTopicIndex(currentPath);}
        else { setModal({ type: "info", title: "Split", body: "Split works on course or topic directories." });; return;}

        if (n === 0) {
            setModal({ body: "Nothing to split — index has no inline entries.", title: "Split", type: "info" });
        } else {
            refresh();
            doSave(`Split ${n} entries in ${basename(currentPath)}`);
            setModal({
                body: `Extracted ${n} inline entries into separate files.`,
                title: "Split complete",
                type: "info",
            });
        }
    }, [currentIsDir, currentDepth, currentPath, refresh, doSave]),

    // ── Delete ────────────────────────────────────────────────────────────
     confirmDelete = useCallback(() => {
        if (!current) {return;}
        setModal({
            message: `Delete ${current.node.name}? This cannot be undone (but git can recover).`,
            onConfirm: () => {
                const p = current.node.path;
                deletePath(p);
                refresh();
                closeModal();
                doSave(`Delete ${relative(process.cwd(), p)}`);
            },
            title: "Delete",
            type: "confirm",
        });
    }, [current, refresh, closeModal, doSave]),

    // ── Rename ────────────────────────────────────────────────────────────
     confirmRename = useCallback(() => {
        if (!current) {return;}
        const oldName = currentIsDir ? current.node.name : basename(current.node.name, ".json5");
        setModal({
            initial: oldName,
            label: "New name",
            onSubmit: (newNameRaw) => {
                const newName = slugify(newNameRaw);
                if (!newName || newName === oldName) {  closeModal();; return; }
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
            title: "Rename",
            type: "prompt",
        });
    }, [current, currentIsDir, refresh, closeModal, doSave]),

    // ── New-anywhere menu ─────────────────────────────────────────────────
     handleNew = useCallback(() => {
        const items: { label: string; action: () => void }[] = [];

        if (currentPath === CONTENT_DIR) {
            items.push({ action: createCourse, label: "New course (at root)" });
        } else if (currentDepth === 1) {
            items.push({ action: () =>{  createTopic(currentIsDir ? currentPath : currentDir); }, label: "New topic here" });
        } else if (currentDepth === 2) {
            items.push({ action: () =>{  createLesson(currentIsDir ? currentPath : currentDir); }, label: "New lesson here" });
        }

        if (currentIsDir && currentDepth >= 1) {
            items.push({ action: () =>{  createTopic(currentPath); }, label: "New topic here" });
        }
        if (currentIsDir && currentDepth >= 2) {
            items.push({ action: () =>{  createLesson(currentPath); }, label: "New lesson here" });
        }
        if (!currentIsDir && extname(currentPath) === ".json5") {
            items.push({ action: () =>{  addQuestion(currentPath); }, label: "Add question template…" });
        }

        if (items.length === 0) {items.push({ label: "(no actions available here)", action: closeModal });}
        setModal({ items, title: "Create", type: "menu" });
    }, [currentPath, currentIsDir, currentDepth, currentDir, createCourse, createTopic, createLesson, addQuestion, closeModal]);

    // ── Input ─────────────────────────────────────────────────────────────
    useInput((input, key) => {
        if (modal.type !== "none") {return;}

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
            if (!target) { setModal({ type: "info", title: "AI", body: "Select a course directory first." });; return;}
            aiCreateTopic(target);
            return;
        }
        if (input === "e" || key.return) {
            if (!current) {return;}
            if (currentIsDir) {
                setExpanded((p) => {
                    const next = new Set(p);
                    if (next.has(currentPath)) {next.delete(currentPath);}
                    else {next.add(currentPath);}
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
        if (!current) {return null;}
        if (current.node.type === "dir") {
            return { entries: current.node.children?.length ?? 0, kind: "dir" as const };
        }
        try {
            const data = readJson5(currentPath);
            return {
                kind: "file" as const,
                lessons: Array.isArray(data.lessons) ? data.lessons.length : undefined,
                prereqs: Array.isArray(data.prerequisites) ? data.prerequisites.length : undefined,
                questions: Array.isArray(data.questions) ? data.questions.length : undefined,
                title: data.title ?? data.topic_id ?? data.id ?? "(untitled)",
                topics: Array.isArray(data.topics) ? data.topics.length : undefined,
            };
        } catch {
            return { kind: "file" as const, title: "(parse error)" };
        }
    }, [current, currentPath]),

    // ── Render ────────────────────────────────────────────────────────────
     visible = flat.slice(scrollStart, scrollStart + visibleHeight),

     dbColor = dbStatus === "ok" ? "green" : dbStatus === "error" ? "red" : dbStatus === "syncing" ? "yellow" : "gray",
     dbLabel =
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
                        const actualIdx = scrollStart + i,
                         isSel = actualIdx === cursor,
                         isExp = expanded.has(item.node.path),
                         prefix = "  ".repeat(item.depth),
                         icon = item.node.type === "dir" ? (isExp ? "▼" : "▶") : "·",
                         display = item.node.type === "file"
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
                            { action: () =>{  acceptAITopic(modal.parentPath, modal.data); }, label: "✓ Accept and write files" },
                            { action: () =>{  editAIJson(modal.parentPath, modal.data); }, label: "✎ Edit JSON before saving" },
                            { action: closeModal, label: "✗ Cancel" },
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
