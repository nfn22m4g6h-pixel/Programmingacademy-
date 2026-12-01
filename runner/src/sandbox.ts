import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile, chmod } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export type Language = "cpp" | "csharp" | "javascript" | "typescript";
export interface TestCase { input: string; expected: string }
export interface RunRequest { language: Language; code: string; tests: TestCase[]; timeLimitMs?: number }
export type Verdict = "OK" | "WRONG_ANSWER" | "RUNTIME_ERROR" | "TIME_LIMIT";
export interface TestResult { index: number; verdict: Verdict; stdout: string; stderr: string; exitCode: number; expected: string }
export interface RunResult { compileError: string | null; results: TestResult[]; durationMs: number }

/** startupSec: extra wall-clock allowance for runtime start-up (VM/JIT), so cold starts never cost a correct answer. */
interface LangSpec { image: string; file: string; compile: string | null; run: string; startupSec: number }
export const LANGS: Record<Language, LangSpec> = {
  cpp: { image: "gcc:13", file: "main.cpp", compile: "g++ -O2 -std=c++17 -o /tmp/a.out /src/main.cpp 2>&1", run: "/tmp/a.out", startupSec: 0 },
  csharp: { image: "mono:latest", file: "main.cs", compile: "mcs -nologo -out:/tmp/main.exe /src/main.cs 2>&1", run: "mono /tmp/main.exe", startupSec: 2 },
  javascript: { image: "node:22-alpine", file: "main.js", compile: null, run: "node /src/main.js", startupSec: 2 },
  typescript: { image: "node:22-alpine", file: "main.ts", compile: null, run: "node --experimental-strip-types --no-warnings /src/main.ts", startupSec: 2 },
};

export const MAX_CODE = 64 * 1024;
export const MAX_TESTS = 30;
const MAX_OUT = 64 * 1024;

/** Normalise output: CRLF → LF, strip trailing whitespace per line and trailing blank lines. */
export const normalize = (s: string) => s.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trimEnd();

export function buildScript(spec: LangSpec, nTests: number, tlSec: number) {
  const lines = ["#!/bin/sh", "cd /tmp"];
  if (spec.compile) {
    lines.push(`OUT=$(${spec.compile}); RC=$?`, `if [ $RC -ne 0 ]; then echo "@@COMPILE_ERROR"; echo "$OUT" | head -c 8000 | base64; exit 0; fi`);
  }
  for (let i = 0; i < nTests; i++) {
    lines.push(
      `timeout -s KILL ${tlSec + spec.startupSec} ${spec.run} < /src/in_${i}.txt > /tmp/o 2> /tmp/e; RC=$?`,
      `echo "@@RESULT ${i} $RC"; head -c ${MAX_OUT} /tmp/o | base64; echo "@@ERR"; head -c 4000 /tmp/e | base64; echo "@@END"`,
    );
  }
  return lines.join("\n") + "\n";
}

export function parseOutput(raw: string, tests: TestCase[]): Omit<RunResult, "durationMs"> {
  const dec = (b: string) => Buffer.from(b.replace(/\s+/g, ""), "base64").toString("utf8");
  if (raw.startsWith("@@COMPILE_ERROR")) return { compileError: dec(raw.slice("@@COMPILE_ERROR".length)) || "Compilation failed", results: [] };
  const results: TestResult[] = [];
  const re = /@@RESULT (\d+) (\d+)\n([\s\S]*?)@@ERR\n([\s\S]*?)@@END/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const index = Number(m[1]);
    const exitCode = Number(m[2]);
    const stdout = dec(m[3]);
    const stderr = dec(m[4]);
    const expected = tests[index]?.expected ?? "";
    let verdict: Verdict;
    if (exitCode === 137 || exitCode === 124) verdict = "TIME_LIMIT";
    else if (exitCode !== 0) verdict = "RUNTIME_ERROR";
    else verdict = normalize(stdout) === normalize(expected) ? "OK" : "WRONG_ANSWER";
    results.push({ index, verdict, stdout, stderr, exitCode, expected });
  }
  return { compileError: null, results };
}

function sh(cmd: string, args: string[], timeoutMs: number): Promise<{ code: number; stdout: string; stderr: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    const p = spawn(cmd, args);
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const t = setTimeout(() => { timedOut = true; p.kill("SIGKILL"); }, timeoutMs);
    p.stdout.on("data", (d) => { if (stdout.length < 4 * 1024 * 1024) stdout += d; });
    p.stderr.on("data", (d) => { if (stderr.length < 64 * 1024) stderr += d; });
    p.on("close", (code) => { clearTimeout(t); resolve({ code: code ?? -1, stdout, stderr, timedOut }); });
    p.on("error", () => { clearTimeout(t); resolve({ code: -1, stdout, stderr: "spawn failed", timedOut }); });
  });
}

export async function dockerAvailable() {
  const r = await sh("docker", ["info", "--format", "{{.ServerVersion}}"], 5000);
  return r.code === 0;
}

/**
 * Executes untrusted code inside a throw-away container:
 * no network, read-only root FS, non-root user, all capabilities dropped,
 * memory/CPU/PID limits, per-test wall-clock timeout, global hard kill.
 */
export async function runInSandbox(req: RunRequest): Promise<RunResult> {
  const spec = LANGS[req.language];
  const tests = req.tests.length ? req.tests : [{ input: "", expected: "" }];
  const tlSec = Math.max(1, Math.min(10, Math.ceil((req.timeLimitMs ?? 2000) / 1000)));
  const dir = await mkdtemp(path.join(tmpdir(), "pa-run-"));
  const name = `pa-run-${crypto.randomUUID()}`;
  const started = Date.now();
  try {
    await writeFile(path.join(dir, spec.file), req.code);
    await Promise.all(tests.map((t, i) => writeFile(path.join(dir, `in_${i}.txt`), t.input ?? "")));
    await writeFile(path.join(dir, "run.sh"), buildScript(spec, tests.length, tlSec));
    await chmod(dir, 0o755);
    const hardTimeout = 30_000 + tests.length * (tlSec + spec.startupSec) * 1000;
    const r = await sh("docker", [
      "run", "--rm", "--name", name,
      "--network", "none",
      "--memory", "256m", "--memory-swap", "256m",
      "--cpus", "1", "--pids-limit", "64",
      "--read-only", "--tmpfs", "/tmp:rw,exec,nosuid,size=64m",
      "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
      "--user", "65534:65534", "-e", "HOME=/tmp",
      "-v", `${dir}:/src:ro`,
      spec.image, "sh", "/src/run.sh",
    ], hardTimeout);
    if (r.timedOut) {
      await sh("docker", ["kill", name], 5000);
      return { compileError: null, results: tests.map((t, index) => ({ index, verdict: "TIME_LIMIT", stdout: "", stderr: "", exitCode: 137, expected: t.expected })), durationMs: Date.now() - started };
    }
    if (r.code !== 0 && !r.stdout.includes("@@")) throw new Error(`sandbox failure: ${r.stderr.slice(0, 500)}`);
    return { ...parseOutput(r.stdout, tests), durationMs: Date.now() - started };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const WARMUP: Record<Language, string> = {
  cpp: "int main(){return 0;}",
  csharp: "class P{static void Main(){}}",
  javascript: "0",
  typescript: "const x: number = 0;",
};

/** Runs one trivial program per language so images and runtimes are warm before the first student submission. */
export async function warmUp(log: (m: string) => void = console.log) {
  for (const lang of Object.keys(LANGS) as Language[]) {
    const t = Date.now();
    try {
      await runInSandbox({ language: lang, code: WARMUP[lang], tests: [{ input: "", expected: "" }], timeLimitMs: 10_000 });
      log(`warm-up ${lang}: ${Date.now() - t} ms`);
    } catch (e) {
      log(`warm-up ${lang} failed: ${(e as Error).message}`);
    }
  }
}
