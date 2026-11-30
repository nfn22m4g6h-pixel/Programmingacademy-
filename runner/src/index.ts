import express from "express";
import crypto from "node:crypto";
import { dockerAvailable, LANGS, MAX_CODE, MAX_TESTS, runInSandbox, warmUp, type Language } from "./sandbox.js";

const PORT = Number(process.env.RUNNER_PORT ?? 4100);
const TOKEN = process.env.RUNNER_TOKEN ?? "";
const MAX_CONCURRENT = Number(process.env.RUNNER_CONCURRENCY ?? 4);
if (!TOKEN || TOKEN.length < 12) {
  console.error("RUNNER_TOKEN (>=12 chars) is required");
  process.exit(1);
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "512kb" }));

let active = 0;
let warm = false;

app.get("/health", async (_req, res) => {
  res.json({ ok: true, docker: await dockerAvailable(), warm, languages: Object.keys(LANGS), active });
});

app.use((req, res, next) => {
  const h = req.get("authorization") ?? "";
  const given = Buffer.from(h.replace(/^Bearer /, ""));
  const want = Buffer.from(TOKEN);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return res.status(401).json({ error: "unauthorized" });
  next();
});

app.post("/run", async (req, res) => {
  const { language, code, tests, timeLimitMs } = req.body ?? {};
  if (!(language in LANGS)) return res.status(400).json({ error: "unsupported language" });
  if (typeof code !== "string" || code.length === 0 || code.length > MAX_CODE) return res.status(400).json({ error: "invalid code" });
  if (!Array.isArray(tests) || tests.length > MAX_TESTS) return res.status(400).json({ error: "invalid tests" });
  if (active >= MAX_CONCURRENT) return res.status(429).json({ error: "runner busy" });
  active++;
  try {
    const result = await runInSandbox({
      language: language as Language,
      code,
      tests: tests.map((t: { input?: unknown; expected?: unknown }) => ({ input: String(t.input ?? ""), expected: String(t.expected ?? "") })),
      timeLimitMs: Number(timeLimitMs) || 2000,
    });
    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "sandbox error" });
  } finally {
    active--;
  }
});

app.listen(PORT, () => {
  console.log(`PA runner listening on :${PORT}`);
  warmUp().finally(() => { warm = true; });
});
