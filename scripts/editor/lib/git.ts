import { spawn } from "child_process";

function git(args: string[]): Promise<{ ok: boolean; stdout: string; stderr: string }> {
    return new Promise((resolve) => {
        const proc = spawn("git", args, { cwd: process.cwd() });
        let stdout = "",
         stderr = "";
        proc.stdout?.on("data", (d) => (stdout += d.toString()));
        proc.stderr?.on("data", (d) => (stderr += d.toString()));
        proc.on("close", (code) =>{  resolve({ ok: code === 0, stderr, stdout }); });
        proc.on("error", () =>{  resolve({ ok: false, stderr, stdout }); });
    });
}

export async function gitCommitAndPush(message: string): Promise<void> {
    await git(["add", "-A"]);
    const status = await git(["status", "--porcelain"]);
    if (!status.stdout.trim()) {return;}
    const commit = await git(["commit", "-m", message]);
    if (commit.ok) {
        await git(["push"]);
    }
}

export async function gitPull(): Promise<void> {
    await git(["pull", "--rebase", "--autostash"]);
}
