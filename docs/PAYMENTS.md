# PA Payment — integration architecture

Status: **Alif, Dushanbe City and Eskhata are awaiting configuration.** No provider endpoints,
field names or signature schemes have been invented. Each bank's merchant API is available only
under a merchant agreement; implement the adapter from that official documentation.

## What is implemented and tested

| Piece | Where | Notes |
|---|---|---|
| Adapter interface | `server/src/modules/payments/providers.ts` | `createCheckout`, `verifyWebhook`, `refund`, `status` |
| Checkout | `POST /api/payments/checkout` | idempotency key, promo codes, gifts, amount computed server-side in dirams |
| Webhooks | `POST /api/payments/webhooks/:provider` | raw-body signature check in the adapter, every event stored in `PaymentEvent`, de-duplicated on `(provider, eventId)` |
| Activation | `confirmPayment()` in `service.ts` | transactional, idempotent, checks the amount, activates or extends the subscription, issues gift codes, referral reward |
| Refunds | `POST /api/admin/payments/:id/refund` | shortens/expires the subscription, audited |
| Manual payments | admin "confirm" / `POST /api/admin/payments/manual` | for bank transfers, audited with a reference number |
| Sandbox gateway | `SANDBOX` adapter | **development only** (disabled when `NODE_ENV=production`); signs a webhook with HMAC and sends it through the real webhook path |

## Bringing a bank online (checklist)

1. Sign the merchant agreement; obtain merchant ID, secret/keys, webhook (callback) secret and test environment.
2. Put credentials in env vars (`ALIF_*`, `DC_*`, `ESKHATA_*`). Never in the frontend.
3. In `providers.ts`, replace `bankAdapter(...)` for that bank with a real adapter:
   - `createCheckout(payment)` → call the bank's create-invoice/order API with `payment.id` as order ID and
     `payment.amountDiram`; return the hosted payment page URL and the bank's order ID (`externalId`).
   - `verifyWebhook(rawBody, headers)` → verify the signature exactly as documented, then map the bank status
     to `SUCCEEDED | FAILED | CANCELED`, return `eventId`, `externalId`/`paymentId` and the paid amount.
     Prefer an additional server-to-server status query before returning `SUCCEEDED`.
   - `refund(payment)` → call the refund API (until then refunds are executed in the bank's merchant cabinet
     and recorded in the admin panel).
   - `ready()` → return `true` only when credentials are present.
4. Register `https://<api-host>/api/payments/webhooks/alif` (etc.) in the merchant cabinet.
5. Test in the bank's test environment: success, decline, duplicate callback, wrong amount, refund.
