import nodemailer, { type Transporter } from "nodemailer";
import { config, isProd } from "../../config.js";
import { numericCode, sha256, safeEqual } from "../../lib/crypto.js";
import { unavailable } from "../../lib/errors.js";
import { getSetting } from "../../lib/settings.js";

/**
 * One-time codes by email. We generate the code (6 digits), store only its hash and send it with:
 *  - smtp    : any SMTP mailbox (Gmail with an app password, Mail.ru, Yandex, a company server);
 *  - brevo   : Brevo transactional email HTTPS API;
 *  - console : LOCAL DEVELOPMENT ONLY — the code is written to the server log, never in production.
 */
export const devEmailOutbox = new Map<string, string>();

const subject = (code: string) => `${code} — код Programming Academy / рамзи Programming Academy`;
const text = (code: string) =>
  `Ваш код подтверждения: ${code}\nРамзи тасдиқи шумо: ${code}\n\nКод действует 10 минут. Если вы не запрашивали код, просто проигнорируйте это письмо.\nРамз 10 дақиқа амал мекунад. Агар шумо рамз дархост накарда бошед, ин номаро нодида гиред.\n\nProgramming Academy 2.4 International — Learn. Practice. Create.`;
const html = (code: string) => `<!doctype html><html><body style="margin:0;background:#FBFAF6;font-family:Arial,sans-serif;color:#0B1F4B">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="100%" style="max-width:480px;background:#fff;border-radius:16px;border:1px solid #E3E9F6" cellpadding="0" cellspacing="0">
<tr><td style="background:#0B1F4B;border-radius:16px 16px 0 0;padding:20px 24px;color:#C9A227;font-weight:bold;letter-spacing:2px">PROGRAMMING ACADEMY 2.4</td></tr>
<tr><td style="padding:28px 24px">
<p style="margin:0 0 8px">Ваш код подтверждения · Рамзи тасдиқи шумо:</p>
<p style="margin:16px 0;font-size:34px;font-weight:bold;letter-spacing:8px;color:#0B1F4B">${code}</p>
<p style="margin:0;color:#555;font-size:13px">Код действует 10 минут. Если вы не запрашивали код, проигнорируйте письмо.<br>Рамз 10 дақиқа амал мекунад. Агар дархост накарда бошед, номаро нодида гиред.</p>
</td></tr></table></td></tr></table></body></html>`;

interface EmailConfig { provider: "smtp" | "brevo" | "console"; source: "env" | "admin" | null; from: string; host: string; port: number; user: string; pass: string; brevoKey: string }

/** Server env wins; otherwise SMTP settings saved by an administrator in the admin panel. */
async function emailConfig(): Promise<EmailConfig> {
  if (config.EMAIL_PROVIDER !== "console") {
    return { provider: config.EMAIL_PROVIDER, source: "env", from: config.EMAIL_FROM, host: config.SMTP_HOST, port: config.SMTP_PORT, user: config.SMTP_USER, pass: config.SMTP_PASS, brevoKey: config.BREVO_API_KEY };
  }
  const [from, host, port, user, pass] = await Promise.all((["EMAIL_FROM", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"] as const).map((k) => getSetting(k)));
  if (from.value && host.value && user.value && pass.value) {
    return { provider: "smtp", source: "admin", from: from.value, host: host.value, port: Number(port.value) || 465, user: user.value, pass: pass.value, brevoKey: "" };
  }
  return { provider: "console", source: null, from: "", host: "", port: 0, user: "", pass: "", brevoKey: "" };
}

let transporter: { key: string; t: Transporter } | null = null;

async function deliver(to: string, code: string) {
  const cfg = await emailConfig();
  const from = cfg.from;
  if (cfg.provider === "console") {
    if (isProd) throw unavailable("EMAIL_NOT_CONFIGURED");
    devEmailOutbox.set(to, code);
    console.log(`\n[DEV EMAIL — not actually sent] To ${to}: Programming Academy code ${code}\n`);
    return;
  }
  if (!from) throw unavailable("EMAIL_NOT_CONFIGURED", "EMAIL_FROM is not set");
  if (cfg.provider === "smtp") {
    if (!cfg.host || !cfg.user || !cfg.pass) throw unavailable("EMAIL_NOT_CONFIGURED", "SMTP settings are incomplete");
    const key = `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.pass}`;
    if (!transporter || transporter.key !== key) {
      transporter = { key, t: nodemailer.createTransport({ host: cfg.host, port: cfg.port, secure: cfg.port === 465, auth: { user: cfg.user, pass: cfg.pass } }) };
    }
    try {
      await transporter.t.sendMail({ from: { name: config.EMAIL_FROM_NAME, address: from }, to, subject: subject(code), text: text(code), html: html(code) });
    } catch (e) {
      console.error("SMTP send failed", (e as Error).message);
      throw unavailable("EMAIL_SEND_FAILED", "Could not send email");
    }
    return;
  }
  // brevo
  if (!cfg.brevoKey) throw unavailable("EMAIL_NOT_CONFIGURED", "BREVO_API_KEY is not set");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": cfg.brevoKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender: { name: config.EMAIL_FROM_NAME, email: from }, to: [{ email: to }], subject: subject(code), htmlContent: html(code), textContent: text(code) }),
  }).catch(() => null);
  if (!r || !r.ok) {
    console.error("Brevo send failed", r?.status, r ? await r.text() : "network error");
    throw unavailable("EMAIL_SEND_FAILED", "Could not send email");
  }
}

export const emailOtp = {
  name: "email",
  async send(to: string) {
    const code = numericCode(6);
    await deliver(to, code);
    return { codeHash: sha256(`email:${to}:${code}`) };
  },
  async check(to: string, code: string, codeHash: string | null) {
    return Boolean(codeHash) && safeEqual(sha256(`email:${to}:${code}`), codeHash!);
  },
};

export const emailStatus = async () => {
  const c = await emailConfig();
  const configured = c.provider === "console" ? !isProd : c.provider === "smtp" ? Boolean(c.from && c.host && c.user && c.pass) : Boolean(c.from && c.brevoKey);
  return { provider: c.provider, configured, developmentOnly: c.provider === "console", source: c.source, from: c.from || null };
};

/** Sends a test message to check the current email settings (admin panel). */
export async function sendTestEmail(to: string) {
  await deliver(to, "000000");
}
