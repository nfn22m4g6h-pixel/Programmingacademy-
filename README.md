# PROGRAMMING ACADEMY 2.4 INTERNATIONAL

**LEARN. PRACTICE. CREATE.**

International programming-education platform: bilingual (Russian / Tajik) courses in C++, C#, HTML, CSS,
JavaScript, TypeScript and React, a sandboxed code-practice engine, an AI website generator, an AI tutor,
olympiads, verifiable PDF certificates and paid subscriptions in TJS.

| Layer | Stack |
|---|---|
| Frontend (`web/`) | React 19, TypeScript, Vite, Tailwind CSS v4, CodeMirror 6 |
| API (`server/`) | Node 22, Express 5, TypeScript, Zod, Prisma 6 |
| Database | PostgreSQL 16 (Prisma migrations in `server/prisma/migrations`) |
| Code runner (`runner/`) | Separate service; one Docker container per run (no network, read-only, non-root, resource limits) |
| AI | Anthropic Claude API (official SDK), plan-based daily limits, token usage recorded per call |

## Install on a server

On a fresh Ubuntu 24.04 server: `bash scripts/install.sh` (see `docs/DEPLOYMENT.md`).

## Quick start (development)

```bash
npm install
cp .env.example server/.env          # adjust DATABASE_URL etc.
npm run db:migrate && npm run db:seed
# three processes:
RUNNER_TOKEN=dev-runner-token npm run dev -w runner   # needs a Docker daemon
npm run dev -w server                                  # http://localhost:4000
npm run dev -w web                                     # http://localhost:5173
```

Dev logins created by the seed (development only): admin `+992 90 000 00 01` / `Admin12345`,
teacher `+992 90 000 00 02` / `Teacher12345`. Promo code `WELCOME20`.

With `SMS_PROVIDER=console` / `EMAIL_PROVIDER=console` (development only) the OTP is a real one-time code but it
is written to the server log instead of being sent. Codes can go by SMS (Twilio Verify) or email (SMTP or Brevo);
in production, registration stays disabled until a real channel is configured.

## Tests

```bash
npm test -w runner   # sandbox unit + Docker integration tests (C++, C#, TS, timeouts, no network)
npm test -w server   # 45 tests: end-to-end API flows + every seeded task checked against a reference solution in the real runner
```

## Features

* **Auth** — phone registration (+992 and international via libphonenumber), SMS OTP (Twilio Verify),
  bcrypt passwords, server-side sessions in httpOnly SameSite cookies, logout, OTP password reset (revokes
  sessions), roles STUDENT / TEACHER / ADMIN, protected routes, rate limits, origin checks, audit log.
* **Learning** — 11 courses with lessons (markdown + video URL + example code), assignments with hidden
  tests, quizzes, final tests and final projects; progress, lesson history, streaks, goals, achievements,
  notifications, search, portfolio.
* **PA Practice Engine** — editor with syntax highlighting, run with stdin, automated grading, compile/runtime
  errors, saved drafts, FREE limit of 5 tasks/week enforced on the backend.
* **PA Web Studio** — natural-language → HTML/CSS/JS via Claude, templates, live sandboxed preview,
  desktop/tablet/phone preview, save, ZIP export, self-hosted publishing at `/sites/:slug`.
* **PA AI Assistant** — explain code, explain errors, review, exercises, algorithms, step-by-step solutions.
* **Olympiads** — timed C++/C# contests, automatic evaluation, leaderboard, finalisation issuing diplomas.
* **Certificates** — PDF (Cyrillic/Tajik fonts), unique number, QR code to the public verification page,
  issued only after verified completion (all lessons + final tests + final projects).
* **Subscriptions** — FREE / PRO 99 / PREMIUM 199 / BUSINESS 499 TJS, checkout, promo codes, gifts,
  referrals, renewal, cancellation/resume, payment history, backend feature gating, BUSINESS groups (20 seats)
  with a teacher dashboard, feedback and CSV reports.
* **Payments** — provider adapter architecture, signed + de-duplicated webhooks, idempotent activation,
  refunds, manual (bank-transfer) confirmation. See `docs/PAYMENTS.md`.
* **Admin** — analytics, users/roles/blocking, CRUD for courses, lessons/videos, assignments, tests,
  olympiads and problems, certificates (revoke), payments (confirm/refund), subscriptions (grant), promo
  codes, projects, audit log, integration status.

## External integrations — status

| Integration | Status |
|---|---|
| SMS OTP (Twilio Verify) | Implemented against Twilio's public Verify API; **not exercised here** (no credentials). Needs `TWILIO_*` env vars and Tajikistan enabled in Twilio geo-permissions. |
| AI (Anthropic Claude) | Implemented with the official SDK; **not exercised here** (no `ANTHROPIC_API_KEY`). Without a key the API answers `503 AI_NOT_CONFIGURED`; nothing is fabricated. |
| Alif, Dushanbe City, Eskhata | **Awaiting configuration** — merchant agreement and official API docs required; adapters deliberately unimplemented. |
| Code runner | Working and tested (Docker). |
| Website hosting | Self-hosted publishing working; custom domains not implemented. |
| Lesson videos | Video player supports YouTube and direct files; seed lessons have no video URL — add via Admin → Lessons. |

Legal: draft public offer, privacy policy and personal-data consent at `/legal/*` (RU/TG); registration
requires consent and stores its time and version. The drafts must be completed and reviewed by a lawyer.

CI: `.github/workflows/ci.yml` runs type checks, the web build, the Docker sandbox tests and the full server suite.

Deployment: see `docs/DEPLOYMENT.md` and `docker-compose.yml` (images built and the stack verified in production mode).
