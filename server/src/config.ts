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
  // Email one-time codes: smtp (any mailbox: Gmail app password, Mail.ru, Yandex…), brevo (HTTPS API) or console (dev only)
  EMAIL_PROVIDER: z.enum(["smtp", "brevo", "console"]).default("console"),
  EMAIL_FROM: z.string().optional().default(""),
  EMAIL_FROM_NAME: z.string().default("Programming Academy"),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  BREVO_API_KEY: z.string().optional().default(""),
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
  // Session cookie "Secure" flag. Defaults to on in production; set false only while the site has no HTTPS yet.
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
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
// Console transports never deliver codes in production (they refuse to send there). Without a real channel the
// site still runs, but registration and password reset report "not configured" until SMS or email is set up.
if (isProd && config.SMS_PROVIDER === "console" && config.EMAIL_PROVIDER === "console") {
  console.warn("WARNING: no verification channel configured (SMS_PROVIDER=twilio or EMAIL_PROVIDER=smtp|brevo): registration is disabled until one is set.");
}
export const cookieSecure = config.COOKIE_SECURE ? config.COOKIE_SECURE === "true" : isProd;
if (isProd && !cookieSecure) console.warn("WARNING: COOKIE_SECURE=false — use only until HTTPS is configured.");
export const paymentSandboxEnabled = !isProd && config.PAYMENT_SANDBOX_ENABLED;
