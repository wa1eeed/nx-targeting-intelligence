# Configuration

All configuration is via environment variables, read centrally in
[`src/lib/env.ts`](../src/lib/env.ts). Set them in `.env` locally and in Coolify for
production. **Never commit `.env` or any secret.**


## Settings page audit (2026-12-31)

Owner screenshot review: «وش تبيع NX ولمن» was NX-specific, inner tabs
duplicated the side rail, services/products purpose was unclear, and
«القوالب والدروس» mechanism was opaque. Findings — what each field feeds:

| Field/section | Read by | Verdict |
|---|---|---|
| companyProfile (legalName/about/website/email) | MCP `get_workspace_context` only | Kept; tenant identity lives here, platform copy stays generic |
| offerings (services/products) | MCP workspace context; AI matches lead need → offering in targeting/messages | Kept, UI now explains use with example |
| policies (general/research/marketing/followup) | MCP workspace context | Kept, renamed «كيف نشتغل», generic AI wording |
| operationLimits maxCompaniesPerRun/researchDepth | MCP context (instruction, not enforced) | Kept, labelled honestly as AI instructions |
| emailTemplates | MCP workspace context only; never sent, no usage counter | Kept as «قوالب الرسائل المرجعية» with preview; sending templates are journey steps per campaign |
| learnings (lessons) | Was: appended by `save_business_learning`, fed straight back into workspace context, no source/approval | Fixed: pending «اقتراح غير معتمد» until owner approves; only approved reach context; source+confidence required from AI |
| products/pricing/idealCustomers columns | Read nowhere | Dead: writes closed in `updateSettings`, columns/data kept |
| Inner tabs الشركة/وش نبيع/السياسات/الحدود | Duplicated rail navigation level | Removed; stacked headed sections, one save |

## Required

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | Signing key for the session JWT (≥ 16 chars; use 48 bytes base64) |
| `ADMIN_EMAIL` | The single manager's login email |
| `ADMIN_PASSWORD` | The single manager's login password |
| `MCP_TOKEN` | Secret that authenticates the Claude MCP connector (token-in-URL) |

`assertServerSecrets()` reports which of `AUTH_SECRET`, `ADMIN_EMAIL`,
`ADMIN_PASSWORD`, `MCP_TOKEN` are missing or too short.

## Deployment

| Variable | Purpose | Default |
|---|---|---|
| `APP_URL` | Public base URL (used by unsubscribe links, TikTok OAuth redirect) | `http://localhost:3000` |
| `CRON_SECRET` | Shared secret the journey-cron worker sends to `/api/cron/journey` | — |
| `NODE_ENV` | `production` enables secure cookies | `development` |

## Email (Resend)

| Variable | Purpose |
|---|---|
| `RESEND_API_KEY` | Enables sending (without it, drafting/approval work; sending is off) |
| `RESEND_FROM` | Default From address |
| `RESEND_REPLY_TO` | Optional Reply-To |
| `RESEND_WEBHOOK_SECRET` | Svix signing secret for delivery/inbound webhooks |

## Media storage (Cloudflare R2)

| Variable | Purpose |
|---|---|
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | R2 credentials |
| `R2_PUBLIC_URL` | Public base URL serving the bucket (custom domain or `pub-xxxx.r2.dev`) |

## TikTok

| Variable | Purpose |
|---|---|
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | TikTok for Developers app credentials |

(The OAuth redirect is `${APP_URL}/api/tiktok/callback`; tokens are stored in the DB.)

## Generating secrets

```bash
openssl rand -base64 48   # AUTH_SECRET
openssl rand -hex 32      # MCP_TOKEN / CRON_SECRET
```

## Settings stored in the database

Business knowledge and operational policy are **not** env vars — they live in the
`Setting` singleton and are edited in the UI (or via `update_settings` over MCP):
company profile, offerings/pricing notes, Claude instructions and policies, operation
limits (`maxCompaniesPerRun`; sending limits below), email signature and templates,
`resendSettings` (from/replyTo override), and `tiktokSettings` (connection tokens).
Env values take precedence where both exist (e.g. `RESEND_FROM` over
`resendSettings.from`).


### Sending limits (one place only)

Settings → **وقت الإرسال وحدوده** is the single place for daily sending
limits (the duplicate field in the limits tab was removed 2026-12-30, and
saving that tab preserves these keys exactly):

| Setting | UI label | Meaning |
|---|---|---|
| `globalDailyLimit` | أقصى رسائل استهداف باليوم من كل الحملات | All-campaigns daily total. Set it below the shared Resend daily allowance to reserve the rest for platform notifications/signals. `0` stops outreach sending entirely. Legacy `maxEmailsPerDay` mirrors it for old readers. |
| `campaignDailyLimit` | الحد اليومي الافتراضي لأي حملة | Default each campaign inherits unless it customizes its own daily limit. |

A campaign's effective daily cap is the smaller of its own limit and the
all-campaigns total (`effectiveCaps` in `src/lib/services/scheduling.ts`);
the campaign form and page show that effective number.

### Delivery stop settings (owner-editable, no code values)

Settings → **سلامة الإرسال** → **إيقاف الإرسال التلقائي إذا ارتفعت الرسائل
المرتدة أو الشكاوى** is the single place for these rules. Values live in
`Setting.operationLimits` and are parsed by `parseSchedulingConfig`:

| Setting | Default | Meaning |
|---|---:|---|
| `stopAutomatedOnHighBounce` | on | Stop automated sending when the bounce rate crosses the limit |
| `bounceStopScope` | `all` | `all`, or `new_addresses_only` (follow-ups to already-delivered addresses continue) |
| `bounceRateMaxPct` | 5 | Stop only above this bounce percentage |
| `bounceRateWindowDays` | 7 | Recent days included in the rate |
| `bounceRateMinSent` | 50 | Minimum sent messages before the rule can stop sending |
| `stopAutomatedOnHighComplaints` | off | Stop all automated sending at the complaint limit |
| `complaintRateMaxPct` | 0.3 | Complaint percentage that stops sending |
| `blockRepeatedBounceDomain` | on | Stop one recipient domain whose addresses keep bouncing |
| `domainBounceMinCount` | 3 | Minimum bounced messages to that domain |
| `domainBounceMinSharePct` | 50 | Minimum bounced share of messages to that domain |
| `domainBounceWindowDays` | 90 | Recent days included in the domain rule |

Legacy `healthAutoStop`, `bounceStopPct`, `complaintStopPct`, and
`healthMinSample` migrate into the unified settings on read and are removed
on the next scheduling save. Manual owner sends are not stopped by the
bounce/complaint rule.
