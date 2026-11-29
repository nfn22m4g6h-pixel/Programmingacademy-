import { existsSync } from "node:fs";
import { z } from "zod";

// Local development convenience: load server/.env if present (real env vars always win).
if (existsSync(".env")) process.loadEnvFile(".env");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  PUBLIC_WEB_URL: z.string().default("http://localhost:5173"),
  PUBLIC_API_URL: z.string().default("http://localhost:4000"),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  SMS_PROVIDER: z.enum(["twilio", "console"]).default("console"),
  TWILIO_ACCOUNT_SID: z.string().optional().default(""),
  TWILIO_AUTH_TOKEN: z.string().optional().default(""),
  TWILIO_VERIFY_SERVICE_SID: z.string().optional().default(""),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().default("claude-opus-5-5"),
  RUNNER_URL: z.string().default("http://localhost:4100"),
  RUNNER_TOKEN: z.string().default(""),
  ALIF_MERCHANT_ID: z.string().optional().default(""),
  ALIF_SECRET_KEY: z.string().optional().default(""),
  DC_MERCHANT_ID: z.string().optional().default(""),
  DC_SECRET_KEY: z.string().optional().default(""),
  ESKHATA_MERCHANT_ID: z.string().optional().default(""),
  ESKHATA_SECRET_KEY: z.string().optional().default(""),
  PAYMENT_SANDBOX_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === "true"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsed.data;
export const isProd = config.NODE_ENV === "production";

// Safety rails: development-only transports can never run in production.
if (isProd && config.SMS_PROVIDER === "console") {
  console.error("SMS_PROVIDER=console is development-only. Configure Twilio Verify for production.");
  process.exit(1);
}
export const paymentSandboxEnabled = !isProd && config.PAYMENT_SANDBOX_ENABLED;
