import { config } from "../config.js";
import { unavailable } from "./errors.js";

export type RunnerLanguage = "cpp" | "csharp" | "javascript" | "typescript";
export interface RunnerTest { input: string; expected: string }
export interface RunnerResult {
  compileError: string | null;
  results: { index: number; verdict: "OK" | "WRONG_ANSWER" | "RUNTIME_ERROR" | "TIME_LIMIT"; stdout: string; stderr: string; exitCode: number; expected: string }[];
  durationMs: number;
}

/** Calls the isolated runner service. Student code is NEVER executed in this process. */
export async function runCode(language: RunnerLanguage, code: string, tests: RunnerTest[], timeLimitMs = 2000): Promise<RunnerResult> {
  let r: Response;
  try {
    r = await fetch(`${config.RUNNER_URL}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.RUNNER_TOKEN}` },
      body: JSON.stringify({ language, code, tests, timeLimitMs }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw unavailable("RUNNER_UNAVAILABLE", "Code execution service is unavailable");
  }
  if (r.status === 429) throw unavailable("RUNNER_BUSY", "Code execution service is busy, retry shortly");
  if (!r.ok) throw unavailable("RUNNER_UNAVAILABLE", `Runner responded ${r.status}`);
  return (await r.json()) as RunnerResult;
}

export async function runnerHealth() {
  try {
    const r = await fetch(`${config.RUNNER_URL}/health`, { signal: AbortSignal.timeout(3000) });
    return (await r.json()) as { ok: boolean; docker: boolean };
  } catch {
    return { ok: false, docker: false };
  }
}

export interface StoredTestCase { input: string; expected: string; hidden?: boolean }

/** Grades code against stored tests; hidden test I/O is redacted in the returned details. */
export async function grade(language: RunnerLanguage, code: string, cases: StoredTestCase[], timeLimitMs = 2000) {
  const res = await runCode(language, code, cases.map(({ input, expected }) => ({ input, expected })), timeLimitMs);
  if (res.compileError) {
    return { status: "COMPILE_ERROR" as const, passed: 0, total: cases.length, details: { compileError: res.compileError, tests: [] } };
  }
  const tests = res.results.map((r) => {
    const hidden = Boolean(cases[r.index]?.hidden);
    return {
      index: r.index,
      verdict: r.verdict,
      hidden,
      input: hidden ? null : cases[r.index]?.input,
      expected: hidden ? null : r.expected,
      stdout: hidden ? null : r.stdout.slice(0, 4000),
      stderr: r.stderr.slice(0, 2000),
    };
  });
  const passed = tests.filter((t) => t.verdict === "OK").length;
  const firstBad = tests.find((t) => t.verdict !== "OK");
  const status =
    passed === cases.length ? ("ACCEPTED" as const)
    : firstBad?.verdict === "TIME_LIMIT" ? ("TIME_LIMIT" as const)
    : firstBad?.verdict === "RUNTIME_ERROR" ? ("RUNTIME_ERROR" as const)
    : ("WRONG_ANSWER" as const);
  return { status, passed, total: cases.length, details: { compileError: null, tests, durationMs: res.durationMs } };
}

/**
 * HTML/CSS assignments are graded statically (no code execution): each test case's `input`
 * is a case-insensitive regular expression that must match the submission; `expected` is a label.
 */
export function gradeHtml(code: string, cases: StoredTestCase[]) {
  const tests = cases.map((c, index) => {
    let ok = false;
    try { ok = new RegExp(c.input, "is").test(code); } catch { ok = false; }
    return { index, verdict: ok ? ("OK" as const) : ("WRONG_ANSWER" as const), hidden: false, input: null, expected: c.expected, stdout: null, stderr: "" };
  });
  const passed = tests.filter((t) => t.verdict === "OK").length;
  return { status: passed === cases.length ? ("ACCEPTED" as const) : ("WRONG_ANSWER" as const), passed, total: cases.length, details: { compileError: null, tests } };
}
