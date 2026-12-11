# Deployment

Self-hosted with Docker Compose on **Coolify**. Live at **https://isales.nx.sa**.

## Services (`docker-compose.yml`)

| Service | Role |
|---|---|
| `app` | The Next.js app. Uses `expose` (not `ports`) — Coolify's proxy routes the domain internally and handles TLS. Listens on 3000. |
| `journey-worker` | Reuses the app image but runs `scripts/journey-cron.mjs` — a 60s loop that calls `/api/cron/journey` so delayed/time-based journey steps fire 24/7. |
| `db` | `postgres:16-alpine`. **No `ports:` block** — reachable only on the internal Docker network. Data persists in the `nx_pgdata` volume. |

## First deploy on Coolify

1. Connect the GitHub repo in Coolify and choose **Docker Compose**.
2. Set the environment variables from [CONFIGURATION.md](CONFIGURATION.md) in Coolify
   (do **not** commit `.env`). Include `CRON_SECRET` so the worker is accepted.
3. Point the domain `isales.nx.sa` at the **`app`** service (port 3000; Coolify handles
   TLS).
4. Leave `db` internal — never expose its port.
5. Deploy. On each boot the app runs `prisma migrate deploy`, seeds if empty
   (`scripts/seed-if-empty.mjs`), then starts (`start:prod`).

## Release workflow

- Commit and push to `main`. Coolify redeploys on push.
- **Migrations apply automatically** on boot (`prisma migrate deploy`). Keep migrations
  additive and committed.
- The app is **not** deployed from this development environment — pushing to `main` and
  deploying on Coolify is the only path to production.

## Health & observability

- Health check: `GET /api/health`.
- Action audit: the `OperationLog` table records every MCP/UI state change.
- Worker logs: `journey-worker` logs each tick that executes or schedules an action.

## Webhooks to configure

| Provider | URL |
|---|---|
| Resend (delivery + inbound) | `https://isales.nx.sa/api/webhooks/resend` |
| TikTok (publish status + auth) | `https://isales.nx.sa/api/webhooks/tiktok` |

## Data & backups

All data is in the `db` service's `nx_pgdata` volume. Back it up with the host's volume
backup (Coolify) or `pg_dump` from within the internal network. Data survives
`docker compose restart` and rebuilds.
