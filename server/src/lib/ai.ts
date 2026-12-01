import Anthropic from "@anthropic-ai/sdk";
import type { AIFeature } from "@prisma/client";
import { config } from "../config.js";
import { prisma } from "./db.js";
import { HttpError, unavailable } from "./errors.js";
import type { PlanDef } from "./plans.js";
import { getSetting } from "./settings.js";

let client: { key: string; c: Anthropic } | null = null;
const getClient = async () => {
  const { value } = await getSetting("ANTHROPIC_API_KEY");
  if (!value) throw unavailable("AI_NOT_CONFIGURED", "AI service is awaiting configuration (ANTHROPIC_API_KEY)");
  if (!client || client.key !== value) client = { key: value, c: new Anthropic({ apiKey: value }) };
  return client.c;
};

export const aiStatus = async () => {
  const { value, source } = await getSetting("ANTHROPIC_API_KEY");
  return { configured: Boolean(value), source, model: config.AI_MODEL };
};

/** Checks the configured key with a free metadata request (no tokens used). */
export async function testAiKey() {
  const c = await getClient();
  try {
    const m = await c.models.retrieve(config.AI_MODEL);
    return { ok: true as const, model: m.id };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { ok: false as const, error: "AI_KEY_REJECTED" };
    if (e instanceof Anthropic.NotFoundError) return { ok: false as const, error: "AI_MODEL_UNAVAILABLE" };
    if (e instanceof Anthropic.APIError) return { ok: false as const, error: `AI_PROVIDER_ERROR` };
    return { ok: false as const, error: "AI_PROVIDER_UNREACHABLE" };
  }
}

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
  const c = await getClient();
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
