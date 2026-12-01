import type { Payment, PaymentProvider } from "@prisma/client";
import { config, paymentSandboxEnabled } from "../../config.js";
import { hmac, safeEqual } from "../../lib/crypto.js";
import { HttpError, unavailable } from "../../lib/errors.js";

export interface WebhookResult {
  eventId: string;
  paymentId?: string;
  externalId?: string;
  status: "SUCCEEDED" | "FAILED" | "CANCELED";
  amountDiram: number;
}

export interface PaymentAdapter {
  key: PaymentProvider;
  name: string;
  /** true only when credentials exist AND the official integration has been implemented & certified */
  ready(): boolean;
  status(): { ready: boolean; state: "ready" | "awaiting_configuration" | "development_only" | "disabled"; note: string };
  createCheckout(p: Payment): Promise<{ redirectUrl: string; externalId?: string }>;
  verifyWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): Promise<WebhookResult>;
  refund(p: Payment): Promise<void>;
}

/**
 * Bank acquiring adapters for Tajikistan.
 * Their merchant APIs are only available under a merchant agreement; we deliberately do NOT invent
 * endpoints, field names or signature schemes. Each adapter stays "awaiting_configuration" until:
 *   1. the merchant agreement is signed and credentials are placed in env vars, and
 *   2. createCheckout / verifyWebhook / refund are implemented from the official documentation.
 * See docs/PAYMENTS.md for the integration checklist.
 */
function bankAdapter(key: PaymentProvider, name: string, creds: () => boolean): PaymentAdapter {
  const notReady = () => unavailable("PAYMENT_PROVIDER_NOT_CONFIGURED", `${name} integration is awaiting merchant credentials and official API documentation`);
  return {
    key,
    name,
    ready: () => false,
    status: () => ({
      ready: false,
      state: "awaiting_configuration",
      note: creds() ? "Credentials present — official API implementation pending (docs/PAYMENTS.md)" : "Merchant credentials not configured",
    }),
    async createCheckout() { throw notReady(); },
    async verifyWebhook() { throw new HttpError(501, "PAYMENT_PROVIDER_NOT_IMPLEMENTED"); },
    async refund() { throw notReady(); },
  };
}

const SANDBOX_SECRET = () => `sandbox:${config.SESSION_SECRET}`;
export const signSandbox = (body: string) => hmac(body, SANDBOX_SECRET());

/** Development-only simulated gateway: exercises the full signed-webhook → activation pipeline. Disabled in production. */
const sandbox: PaymentAdapter = {
  key: "SANDBOX",
  name: "Sandbox (development)",
  ready: () => paymentSandboxEnabled,
  status: () => ({ ready: paymentSandboxEnabled, state: paymentSandboxEnabled ? "development_only" : "disabled", note: "Simulated payments for local testing; never available in production" }),
  async createCheckout(p) {
    if (!paymentSandboxEnabled) throw unavailable("PAYMENT_PROVIDER_NOT_CONFIGURED");
    return { redirectUrl: `${config.PUBLIC_WEB_URL}/checkout/sandbox/${p.id}`, externalId: `sbx_${p.id}` };
  },
  async verifyWebhook(raw, headers) {
    if (!paymentSandboxEnabled) throw new HttpError(404, "NOT_FOUND");
    const sig = String(headers["x-pa-signature"] ?? "");
    if (!sig || !safeEqual(sig, signSandbox(raw.toString("utf8")))) throw new HttpError(401, "INVALID_SIGNATURE");
    const b = JSON.parse(raw.toString("utf8")) as { eventId: string; paymentId: string; status: WebhookResult["status"]; amountDiram: number };
    return { eventId: b.eventId, paymentId: b.paymentId, status: b.status, amountDiram: b.amountDiram };
  },
  async refund() { /* nothing to call */ },
};

/** Offline/bank-transfer payments confirmed by an administrator (audited). */
const manual: PaymentAdapter = {
  key: "MANUAL",
  name: "Manual (admin-confirmed)",
  ready: () => false,
  status: () => ({ ready: false, state: "ready", note: "Admin confirms offline payments in the admin dashboard" }),
  async createCheckout() { throw new HttpError(400, "MANUAL_NOT_SELF_SERVICE"); },
  async verifyWebhook() { throw new HttpError(404, "NOT_FOUND"); },
  async refund() { /* recorded only */ },
};

export const ADAPTERS: Record<PaymentProvider, PaymentAdapter> = {
  ALIF: bankAdapter("ALIF", "Alif", () => Boolean(config.ALIF_MERCHANT_ID && config.ALIF_SECRET_KEY)),
  DUSHANBE_CITY: bankAdapter("DUSHANBE_CITY", "Dushanbe City", () => Boolean(config.DC_MERCHANT_ID && config.DC_SECRET_KEY)),
  ESKHATA: bankAdapter("ESKHATA", "Eskhata", () => Boolean(config.ESKHATA_MERCHANT_ID && config.ESKHATA_SECRET_KEY)),
  SANDBOX: sandbox,
  MANUAL: manual,
};

export const providerStatuses = () =>
  (["ALIF", "DUSHANBE_CITY", "ESKHATA", "SANDBOX"] as PaymentProvider[]).map((k) => ({ key: k, name: ADAPTERS[k].name, ...ADAPTERS[k].status() }));
