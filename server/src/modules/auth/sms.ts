import { config, isProd } from "../../config.js";
import { numericCode, sha256, safeEqual } from "../../lib/crypto.js";
import { unavailable } from "../../lib/errors.js";

/**
 * SMS OTP providers.
 *  - twilio  : Twilio Verify (real SMS delivery, code generated & checked by Twilio).
 *  - console : LOCAL DEVELOPMENT ONLY. Generates a real one-time code (hashed in DB) but delivers it
 *              to the server log instead of a phone. Refused at startup when NODE_ENV=production.
 */
export interface SmsProvider {
  name: string;
  /** returns codeHash if the platform generated the code itself */
  send(phone: string): Promise<{ codeHash: string | null }>;
  check(phone: string, code: string, codeHash: string | null): Promise<boolean>;
}

/** In-memory outbox of the console provider (dev/test only), used by automated tests. */
export const devOutbox = new Map<string, string>();

const consoleProvider: SmsProvider = {
  name: "console",
  async send(phone) {
    if (isProd) throw unavailable("SMS_NOT_CONFIGURED");
    const code = numericCode(6);
    devOutbox.set(phone, code);
    console.log(`\n[DEV SMS — not delivered to a phone] To ${phone}: Programming Academy code ${code}\n`);
    return { codeHash: sha256(`${phone}:${code}`) };
  },
  async check(phone, code, codeHash) {
    if (!codeHash) return false;
    return safeEqual(sha256(`${phone}:${code}`), codeHash);
  },
};

const twilioProvider: SmsProvider = {
  name: "twilio",
  async send(phone) {
    const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_VERIFY_SERVICE_SID: svc } = config;
    if (!sid || !token || !svc) throw unavailable("SMS_NOT_CONFIGURED", "Twilio Verify credentials are not configured");
    const r = await fetch(`https://verify.twilio.com/v2/Services/${svc}/Verifications`, {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: phone, Channel: "sms" }),
    });
    if (!r.ok) {
      console.error("Twilio Verify send failed", r.status, await r.text());
      throw unavailable("SMS_SEND_FAILED", "Could not send SMS");
    }
    return { codeHash: null };
  },
  async check(phone, code) {
    const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_VERIFY_SERVICE_SID: svc } = config;
    const r = await fetch(`https://verify.twilio.com/v2/Services/${svc}/VerificationCheck`, {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: phone, Code: code }),
    });
    if (r.status === 404) return false; // expired / already approved
    if (!r.ok) throw unavailable("SMS_CHECK_FAILED");
    const body = (await r.json()) as { status?: string };
    return body.status === "approved";
  },
};

export const sms: SmsProvider = config.SMS_PROVIDER === "twilio" ? twilioProvider : consoleProvider;
export const smsStatus = () => ({
  provider: sms.name,
  configured: sms.name === "twilio" ? Boolean(config.TWILIO_ACCOUNT_SID && config.TWILIO_AUTH_TOKEN && config.TWILIO_VERIFY_SERVICE_SID) : !isProd,
  developmentOnly: sms.name === "console",
});
