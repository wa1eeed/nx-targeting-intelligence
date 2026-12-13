# Architecture

## Principle: Claude is the engine, the platform is the memory

The platform deliberately contains **no AI**. It does not call the Claude API, run an
agent framework, or host a chat. Instead, Claude (through the user's own Claude Cowork
subscription) connects to the platform over a **Remote MCP connector** and drives the
work by calling a constrained set of tools. The platform's job is everything
conventional software does better than a model: durable storage, validation,
permissions, statistics, scheduling of time-based steps, and the actual execution of
side effects (sending an email, recording an outcome).

This keeps the system auditable and safe: every action Claude can take is an explicit,
logged tool with the same business rules the UI enforces, and there is no path for the
model to reach the database directly.

## High-level components

```
                    ┌─────────────────────────┐
   Claude Cowork ──▶ │  /api/mcp/<token>       │  MCP server (Streamable HTTP)
   (Remote MCP)      │  src/lib/mcp/*          │  34 constrained tools
                    └───────────┬─────────────┘
                                │  (same service layer as the UI)
   Manager (browser) ─────────▶ │
   Next.js App Router pages ──▶ │  src/lib/services/*  ◀── business logic
   src/app/(app)/*              │        │
                                ▼        ▼
                         PostgreSQL (Prisma)   Resend / R2 / TikTok
                                ▲
   journey-cron worker ─────────┘  POST /api/cron/journey every 60s
```

- **UI and MCP share one service layer** (`src/lib/services/*`). Neither bypasses it,
  so rules (eligibility, limits, suppression, logging) apply identically.
- **Webhooks** from Resend (delivery events, inbound mail) and TikTok (publish status,
  auth revocation) land on `/api/webhooks/*`, are signature-verified, then update state.
- **The scheduler** is a standalone worker (`scripts/journey-cron.mjs`) so time-based
  journey steps fire 24/7, independent of when Claude runs.

## The outreach loop

The daily value loop (see [operating-rhythm.md](operating-rhythm.md) for the operational
playbook and the exact Arabic prompts):

1. **Discover** — Claude finds companies matching a campaign's criteria → `upsert_company`.
2. **Qualify** — real opportunities only, above `minQualification` → `upsert_opportunity`.
3. **Verify contact** — a confirmed official email is mandatory before any draft.
4. **Draft** — a personalized, approval-gated email → `create_email_draft`.
5. **Approve & send** — the manager approves in the UI; sending checks eligibility,
   limits, and suppression, then dispatches via Resend.
6. **Track** — Resend webhooks record delivered/opened/clicked/bounced/complained.
7. **Follow up** — due follow-ups and the marketing journey (below) drive next touches.
8. **Learn** — `save_business_learning` and `publish_briefing` feed the command center.

## The marketing journey (automated follow-up)

A campaign can define an **event-driven journey**: a sequence of steps, each with a
trigger (`clicked` / `opened` / `no_open` / `no_reply`, with an optional `afterDays`)
and an action (`auto_send` or `queue`).

- **Immediate steps** (no delay) are executed straight from the open/click webhook.
- **Delayed / time-based steps** create a `JourneyAction` row with a `dueAt`. The cron
  worker calls `/api/cron/journey` every 60s; the app executes any actions that are
  due. This is what powers the live countdown shown in the UI.
- An opportunity's `journeyStatus` (`active` / `stopped` / `done`) prevents re-targeting
  someone who replied, bounced, complained, or was marked Won/Lost. When the journey
  stops, `stopJourney` **cancels every pending `JourneyAction`** for that opportunity and
  the runner skips any non-active opportunity — so a reply cancels the customer's
  already-scheduled follow-ups instead of letting them send.

## Authentication

Single-manager auth (`src/lib/auth.ts`): credentials are checked against
`ADMIN_EMAIL` / `ADMIN_PASSWORD` (constant-time compare), and a signed JWT
(`jose`, HS256, 7-day expiry) is stored in an httpOnly `nx_session` cookie.
Public paths (`/login`, `/api/webhooks/*`, `/api/mcp/*`, `/api/cron/*`,
`/unsubscribe`, `/api/unsubscribe`, `/api/health`) bypass the session check in
middleware. The MCP connector authenticates by its own token, not the session.

> Multi-user accounts and workspaces are intentionally not built — see
> [future/SAAS.md](future/SAAS.md).

## Auditing

Every MCP and UI action that changes state is written to `OperationLog` (tool name,
source `mcp`/`ui`/`system`, status, summary, detail). Opportunity- and company-level
changes also append to the `Activity` timeline.

## Time

All displayed timestamps are pinned to Saudi time (**Asia/Riyadh**) regardless of
server locale.
