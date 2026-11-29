# Deployment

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
