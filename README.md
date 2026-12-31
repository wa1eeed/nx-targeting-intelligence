# NX Targeting Intelligence

An internal B2B targeting, marketing, and business-development platform for
**NX Solutions**. It is the command center, memory, and toolset for the sales and
outreach function — while the **reasoning engine is Claude**, connected over a
Remote MCP connector.

> **Design philosophy.** Anything Claude can do well — research, analysis, writing —
> is *not* rebuilt as an internal engine. Conventional software handles what it does
> best: persistence, validation, permissions, statistics, and the actual execution of
> actions (sending email, recording outcomes). There is no Claude API in the app, no
> n8n, no traditional CRM, no in-app agent framework, no in-app AI chat.

Live deployment: **https://isales.nx.sa** (self-hosted on Coolify). The UI is Arabic,
right-to-left; **all project documentation is in English.**

---

## Table of contents

- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Quick start (local)](#quick-start-local)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Conventions](#conventions)

## What it does

The platform runs a daily outreach loop:

**discover → qualify → verify contact → draft → approve → send → track → follow up → learn**

- **Targeting** — a directory of companies (with classification, discovery source,
  qualification, and archiving) and the **opportunities** derived from them.
- **Campaigns** — targeting briefs that also carry the outreach policy (send window,
  daily limit, default assets) and an optional **event-driven marketing journey**
  (automated follow-up sequence).
- **Messages** — the email send queue (draft → approve → send), inbound replies,
  scheduled automated sends with a live countdown, a per-campaign grouped view, and a
  **sending-health** panel (deliverability, bounce/complaint rates).
- **Email engine** — approval-gated sending via Resend, recipient eligibility checks,
  idempotency, a permanent **suppression list**, delivery-event tracking, merge tags,
  a managed signature, and **one-click unsubscribe** for compliance.
- **Social / TikTok** — a reviewable social-content workflow with a full TikTok
  integration (OAuth, Content Posting API, account stats, post analytics, webhooks,
  scheduling). WhatsApp outreach today is manual via `wa.me`.
- **Command center** — live KPIs, an actionable "needs your attention today" queue,
  the funnel, and executive briefings published by Claude.

Claude touches all of this **only** through a constrained set of MCP tools that share
the same business logic as the UI — never direct database access.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router), TypeScript, React 18 |
| Database | PostgreSQL + Prisma |
| Styling | Tailwind CSS, shadcn/ui-style primitives, Lucide icons, Tajawal font (RTL) |
| AI integration | Model Context Protocol (Remote, Streamable HTTP) on `/api/mcp` |
| Email | Resend (behind an `EmailProvider` abstraction) |
| Media storage | Cloudflare R2 (S3-compatible), public URLs for email/social media |
| Social | TikTok Login Kit + Content Posting + Display API |
| Scheduler | A tiny standalone worker that pings an internal cron endpoint every 60s |
| Deployment | Docker Compose on Coolify (services: `app`, `db`, `journey-cron`) |

## Quick start (local)

Requires Node 20 and a local PostgreSQL.

```bash
cp .env.example .env     # set DATABASE_URL, ADMIN_*, AUTH_SECRET, MCP_TOKEN
npm install
npm run prisma:migrate   # create tables (prisma migrate dev)
npm run db:seed          # base settings + an example campaign
npm run dev              # http://localhost:3000
```

Generate secrets:

```bash
openssl rand -base64 48   # AUTH_SECRET
openssl rand -hex 32      # MCP_TOKEN
```

Checks:

```bash
npm run typecheck         # tsc --noEmit
npm run build             # production build (runs prisma generate)
```

See [docs/CONFIGURATION.md](docs/CONFIGURATION.md) for every environment variable and
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Docker Compose and Coolify.

## Project structure

```
src/
  app/
    (app)/            Authenticated app pages (dashboard, targeting, campaigns, …)
    api/              Route handlers: mcp, cron, webhooks, tiktok, upload, health
    login/            Sign-in
    unsubscribe/      Public one-click unsubscribe page
  components/         UI primitives + feature components
  lib/
    services/         Business logic (the only path to the database)
    mcp/              MCP server + tool definitions
    email/            Email provider abstraction
    storage/          R2 client
    auth.ts, env.ts, …
prisma/
  schema.prisma       Data model
  migrations/         Versioned migrations
scripts/              journey-cron worker, seed-if-empty
docs/                 This documentation set
cowork/               Claude skill + task playbooks (Arabic, used operationally)
```

## Documentation

| Document | What's in it |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, the outreach loop, the journey engine + scheduler, auth, logging |
| [docs/DATABASE.md](docs/DATABASE.md) | Every model, enum, relation, and index |
| [docs/MCP.md](docs/MCP.md) | The Claude connector: setup, token-in-URL auth, every tool, safety rules |
| [docs/EMAIL.md](docs/EMAIL.md) | Sending pipeline, eligibility, suppression, webhooks, unsubscribe, journey, merge tags |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | Resend, Cloudflare R2, TikTok, WhatsApp, Claude MCP |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md) | All environment variables and how to generate secrets |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Docker Compose, Coolify, the cron worker, migrations, health |
| [docs/FEATURES.md](docs/FEATURES.md) | Page-by-page guide to every route |
| [docs/future/SAAS.md](docs/future/SAAS.md) | Deferred multi-tenant SaaS plan (captured, not started) |
| [docs/TASKS.md](docs/TASKS.md) | Open project tasks — recorded here, deleted when completed (owner rule) |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [README.ar.md](README.ar.md) | The original Arabic overview |
| [docs/operating-rhythm.md](docs/operating-rhythm.md) | Daily operating playbook (Arabic — contains the actual Claude prompts) |

## Conventions

See [CLAUDE.md](CLAUDE.md) for the working conventions, including the rule that
**documentation is updated alongside every change**, the commit/deploy workflow, and
the attribution lines.
