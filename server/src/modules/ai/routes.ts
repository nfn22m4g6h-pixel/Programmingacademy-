import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { parse } from "../../lib/validate.js";
import { getEffectivePlan } from "../../lib/entitlements.js";
import { aiStatus, aiUsageToday, askClaude, assertAiQuota } from "../../lib/ai.js";
import rateLimit from "express-rate-limit";

export const aiRouter = Router();
aiRouter.use(requireAuth);
const aiLimiter = rateLimit({ windowMs: 60_000, limit: 10, message: { error: { code: "RATE_LIMITED" } } });

const ACTIONS = {
  explain_code: "Explain what this code does, line by line where useful, for a student.",
  explain_error: "Explain the compiler/runtime error, its likely cause in the code, and how to fix it. Do not just paste a full corrected solution; guide the student.",
  review: "Review the code: correctness, edge cases, style, complexity. Give prioritized, concrete suggestions.",
  exercise: "Generate 3 practice exercises of increasing difficulty on the requested topic, each with input/output examples. Do not include solutions.",
  algorithm: "Help the student understand the algorithm or concept: intuition, step-by-step walk-through on a small example, complexity.",
  solution: "Explain a solution step by step, building it up incrementally, explaining each decision.",
  chat: "Answer the student's programming question.",
} as const;

aiRouter.get("/status", async (req, res) => {
  const plan = await getEffectivePlan(req.user!.id);
  res.json({ ...(await aiStatus()), usedToday: await aiUsageToday(req.user!.id), dailyLimit: plan.aiDailyLimit });
});

aiRouter.post("/assistant", aiLimiter, async (req, res) => {
  const body = parse(
    z.object({
      action: z.enum(Object.keys(ACTIONS) as [keyof typeof ACTIONS, ...(keyof typeof ACTIONS)[]]),
      message: z.string().max(4000).default(""),
      code: z.string().max(20000).optional(),
      error: z.string().max(8000).optional(),
      language: z.string().max(20).optional(),
      locale: z.enum(["ru", "tg"]).default("ru"),
    }),
    req.body,
  );
  const plan = await getEffectivePlan(req.user!.id);
  await assertAiQuota(req.user!.id, plan);
  const langName = body.locale === "tg" ? "Tajik (тоҷикӣ, Cyrillic script)" : "Russian";
  const system = `You are "PA AI Assistant", a patient programming tutor at Programming Academy 2.4 International. Students learn C++, C#, HTML, CSS, JavaScript, TypeScript and React. Always answer in ${langName}. Use Markdown with fenced code blocks. Be accurate and concise; prefer teaching over handing out answers. Task: ${ACTIONS[body.action]}`;
  const parts = [body.message && `Student message:\n${body.message}`, body.language && `Language: ${body.language}`, body.code && `Code:\n\`\`\`${body.language ?? ""}\n${body.code}\n\`\`\``, body.error && `Error output:\n\`\`\`\n${body.error}\n\`\`\``].filter(Boolean);
  if (!parts.length) parts.push("(no input)");
  const r = await askClaude({ userId: req.user!.id, feature: "ASSISTANT", action: body.action, system, prompt: parts.join("\n\n"), maxTokens: 8000, effort: "medium" });
  res.json({ answer: r.text, truncated: r.truncated, usedToday: await aiUsageToday(req.user!.id), dailyLimit: plan.aiDailyLimit });
});
