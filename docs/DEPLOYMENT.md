# Deployment

## Quick install on one server (pilot)

On a fresh Ubuntu 24.04 server (e.g. a 2 GB DigitalOcean droplet), as root:

```bash
git clone <repo-url> /opt/pa && bash /opt/pa/scripts/install.sh
```

The installer installs Docker, adds swap, opens the firewall (SSH/HTTP/HTTPS), generates all secrets into
`/opt/pa/.env` (mode 600, kept on re-runs), asks for the admin phone/password and optionally Gmail for sign-up
codes, builds and starts the stack on port 80, and loads the courses. It prints the site URL at the end.
For a private repository, clone with a read-only token: `git clone https://<token>@github.com/<owner>/<repo>.git`.

Without a domain the site runs over plain HTTP, so the installer sets `COOKIE_SECURE=false`. After adding a
domain and HTTPS, set `COOKIE_SECURE=true` in `.env` and re-run the installer. Without an SMS or email channel
the site runs but registration reports "not configured"; add Gmail to `.env` and re-run to enable it.
On one server the code runner shares the host with the API; move it to its own server before a large launch.

## Topology

```
          ┌──────── web (nginx, static React build) ────────┐
browser ──┤  /api/*, /sites/*  →  api (Express, Node 22)     │
          └──────────────────────────────┬──────────────────┘
                                         │ Prisma
                                     PostgreSQL 16
api ──HTTPS + bearer token──▶ runner (separate VM) ──▶ Docker: one throw-away container per run
```

* The **runner** must not share a host with the API or database: it controls a Docker daemon.
  Each job runs with `--network none`, read-only root FS, non-root user, all capabilities dropped,
  `no-new-privileges`, 256 MB memory, 1 CPU, 64 PIDs, per-test timeout and a hard kill.
  For stronger isolation, configure Docker with gVisor (`--runtime=runsc`) on the runner host.
* Published student sites (`/sites/:slug`) are served with `Content-Security-Policy: sandbox`, which gives
  them an opaque origin so their scripts cannot use platform cookies. Serving them from a separate domain
  is recommended for production.

## Steps

1. `cp .env.example .env` and fill: `SESSION_SECRET` (64 random chars), `POSTGRES_PASSWORD`, `RUNNER_TOKEN`,
   `PUBLIC_WEB_URL`, `PUBLIC_API_URL`, `SMS_PROVIDER=twilio` + Twilio Verify credentials, `ANTHROPIC_API_KEY`,
   `ADMIN_PHONE` / `ADMIN_PASSWORD` for the first admin.
2. `docker compose up -d --build` (the API runs `prisma migrate deploy` on start).
3. Seed reference content once: `docker compose exec api npx tsx prisma/seed.ts` (or use the admin panel).
4. Put TLS in front (Caddy/Traefik/nginx). Cookies are `Secure` in production.
5. Pull sandbox images on the runner host: `docker pull gcc:13 mono:latest node:22-alpine`.

The server refuses to start in production with `SMS_PROVIDER=console`, and the sandbox payment gateway is disabled.

Verified: all three images build and the stack runs in production mode (migrations, admin seeding from env,
login through nginx, code execution API → runner → sandbox container, sandbox gateway refused). Log in to
Docker Hub on build hosts (`docker login`) to avoid anonymous pull rate limits.

## Email codes (alternative to SMS)

Registration and password reset can send the one-time code by email instead of SMS. Production needs at least
one real channel (SMS or email). Options:

* **Gmail SMTP** — enable 2-step verification on the Google account, create an *app password*
  (Google Account → Security → App passwords), then set `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.gmail.com`,
  `SMTP_PORT=465`, `SMTP_USER=<gmail address>`, `SMTP_PASS=<app password>`, `EMAIL_FROM=<same gmail address>`.
  Gmail limits daily sending; fine for a start.
* **Brevo** (free tier, transactional API) — create an API key, verify a sender address, then set
  `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `EMAIL_FROM=<verified sender>`.
* Any other SMTP mailbox (Mail.ru, Yandex, a company mail server) works the same way as Gmail.

Admin → Integrations and `GET /api/auth/otp-channels` show which channels are configured; the registration
form offers only working channels. Only the channel that received the code is marked verified on the user.

## SMS (Twilio Verify)

1. In the Twilio console: copy the **Account SID** (`AC…`, 34 chars) and **Auth Token** from the account dashboard.
2. Verify → Services → Create: name it "Programming Academy", code length 6. Copy its **Service SID** (`VA…`).
3. Messaging → Settings → Geo permissions: enable **Tajikistan** (and other countries you serve).
4. Set `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`.
   Admin → Integrations shows "OK" once all three are present.

## Before going live

- Legal pages (`/legal/terms`, `/legal/privacy`, `/legal/consent`) are drafts: replace the `[bracketed]`
  operator details in `web/src/pages/legal-content.ts`, have a lawyer review them, then set `LEGAL_DRAFT = false`.
  When the texts change, bump `LEGAL_VERSION` there and `TERMS_VERSION` in `server/src/modules/auth/routes.ts`.
- Set up daily PostgreSQL backups and uptime monitoring.
