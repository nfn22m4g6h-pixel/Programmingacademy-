import Anthropic from "@anthropic-ai/sdk";
import type { AIFeature } from "@prisma/client";
import { config } from "../config.js";
import { prisma } from "./db.js";
import { HttpError, unavailable } from "./errors.js";
import type { PlanDef } from "./plans.js";

let client: Anthropic | null = null;
const getClient = () => {
  if (!config.ANTHROPIC_API_KEY) throw unavailable("AI_NOT_CONFIGURED", "AI service is awaiting configuration (ANTHROPIC_API_KEY)");
  client ??= new Anthropic({ apiKey: config.ANTHROPIC_API_KEY });
  return client;
};

export const aiStatus = () => ({ configured: Boolean(config.ANTHROPIC_API_KEY), model: config.AI_MODEL });

export async function aiUsageToday(userId: string) {
  const start = new Date(new Date().toISOString().slice(0, 10));
  return prisma.aIUsage.count({ where: { userId, createdAt: { gte: start } } });
}

export async function assertAiQuota(userId: string, plan: PlanDef) {
  if (plan.aiDailyLimit <= 0) throw new HttpError(402, "PLAN_UPGRADE_REQUIRED", "AI features require PRO or higher");
  const used = await aiUsageToday(userId);
  if (used >= plan.aiDailyLimit) throw new HttpError(429, "AI_DAILY_LIMIT", `Daily AI limit (${plan.aiDailyLimit}) reached`);
  return { used, limit: plan.aiDailyLimit };
}

/** Single Claude call (streamed to avoid HTTP timeouts), records real token usage. */
export async function askClaude(opts: {
  userId: string;
  feature: AIFeature;
  action: string;
  system: string;
  prompt: string;
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
}) {
  const c = getClient();
  let msg;
  try {
    const stream = c.beta.messages.stream({
      model: config.AI_MODEL,
      max_tokens: opts.maxTokens ?? 16000,
      system: opts.system,
      messages: [{ role: "user", content: opts.prompt }],
      output_config: { effort: opts.effort ?? "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    msg = await stream.finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, "AI_PROVIDER_BUSY", "AI provider rate limit, try again shortly");
    if (e instanceof Anthropic.AuthenticationError) throw unavailable("AI_NOT_CONFIGURED", "AI credentials rejected");
    if (e instanceof Anthropic.APIError) throw unavailable("AI_PROVIDER_ERROR", e.message);
    throw unavailable("AI_PROVIDER_ERROR");
  }
  await prisma.aIUsage.create({
    data: { userId: opts.userId, feature: opts.feature, action: opts.action, model: msg.model, inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens },
  });
  if (msg.stop_reason === "refusal") throw new HttpError(422, "AI_REFUSED", "The AI declined this request");
  const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return { text, truncated: msg.stop_reason === "max_tokens" };
}
