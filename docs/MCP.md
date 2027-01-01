# MCP Connector (Claude integration)

Claude connects to the platform as a **Remote MCP connector** (Model Context Protocol,
Streamable HTTP). This is the only way Claude reads or writes platform data — there is
no direct database access. Server: [`src/lib/mcp/server.ts`](../src/lib/mcp/server.ts);
tools: [`src/lib/mcp/tools.ts`](../src/lib/mcp/tools.ts); route handlers:
`src/app/api/mcp/route.ts` and `src/app/api/mcp/[token]/route.ts`.

## Connecting from Claude

Add a **custom connector** in Claude's settings. Because Claude's connectors try OAuth
automatically, the recommended, header-less method is **token-in-URL**:

- **URL:** `https://isales.nx.sa/api/mcp/<MCP_TOKEN>` (no header, no OAuth)

The server validates the token from the path. To stop Claude from starting an OAuth
flow, it returns `404` for `/.well-known/*` discovery paths and `403` **without** a
`WWW-Authenticate` header for a wrong token. Treat the URL as a secret (the token is
part of it).

For MCP Inspector or `curl`, the header method also works: `Authorization: Bearer
<MCP_TOKEN>` against `https://isales.nx.sa/api/mcp`.

```bash
npx @modelcontextprotocol/inspector
# Transport: Streamable HTTP
# URL: http://localhost:3000/api/mcp
# Header: Authorization: Bearer <MCP_TOKEN>
```

After connecting, load the `cowork/` folder as a Claude Skill (`SKILL.md` plus the
task playbooks). Scheduling of Claude's daily run is managed from the Claude
subscription itself — there is **no in-app scheduler for Claude** (the cron worker only
runs time-based journey steps).

## Tools

All 36 tools share the UI's business logic and are written to `OperationLog`.

### Context & performance
- `get_workspace_context` — business profile, offerings, policies, limits, and current state.
- `get_active_campaigns` — active campaigns with company/opportunity/message counts.
- `get_campaign_details` — one campaign with its related companies and opportunities.
- `get_performance_summary` — stats, opportunity distribution, campaign outcomes.

### Companies & contacts
- `search_companies` — search / filter / paginate companies.
- `get_company_details` — full company file (data, contacts, opportunities, messages).
- `upsert_company` — create or update a company (with per-field source + date).
- `update_company_contact_data` — update a company's contact channels.
- `get_companies_with_missing_data` — least-complete companies first (enrichment queue).
- `upsert_contact` — add/update a person with per-channel eligibility.
- `get_company_contacts` — a company's recorded contacts.

### Opportunities & follow-ups
- `list_opportunities` — filter by status, priority, campaign, company.
- `upsert_opportunity` — create/update a qualified opportunity (with evidence).
- `update_opportunity` — status, priority, next action, or follow-up date.
- `get_pending_followups` — opportunities due for follow-up.

### Tasks (assignments for Claude)
- `get_pending_tasks` — pending tasks by priority (auto-reclaims stalled ones).
- `claim_task` — reserve a task (returns a `claimToken`; prevents double execution).
- `complete_task` — complete a claimed task with a result (needs the `claimToken`).
- `fail_task` — mark a task failed with an error (needs the `claimToken`).

### Email
- `create_email_draft` — create a personalized draft (never sends).
- `update_email_draft` — edit an existing draft.
- `get_email_eligibility` — check an address before sending (suppression, contact
  eligibility, campaign status, limits).
- `approve_email` — approve a draft (only permitted over MCP in `RestrictedAutoSend` mode).
- `send_approved_email` — dispatch an approved, eligible email within limits.
- `get_email_history` — outbound/inbound history with filters.
- `get_inbound_emails` — recorded inbound replies, each with the customer's **new** text
  (quote stripped), its current classification + source, and a `needsReview` flag.
- `classify_inbound_reply` — Claude's **smart reply classification**: after reading a reply,
  set an accurate class (`interested` / `requested_stop` / `auto_reply` / `other`) plus an
  optional `note` (reasoning + suggested next action) and `suggestedReply` draft. Updates
  the label + guidance only — never sends, suppresses, or changes the opportunity's status.

### Social (TikTok-first)
- `upsert_social_post` — create/update a reviewable social post (caption, hashtags, media).
- `list_social_posts` — list posts (optional `status`, `platform`).

### Knowledge & briefings
- `publish_briefing` — publish an executive briefing shown in the command center.
- `save_business_learning` — persist a learned lesson to improve future targeting.

### Settings & campaigns
- `update_settings` — update business knowledge / policies / limits.
- `upsert_campaign` — create or update a campaign.
- `get_writing_guidelines` — the composed **Message Writing Guide** (enabled mandatory/
  recommended/forbidden rules for the channel + campaign instructions) that Claude must read
  before drafting. Reading it records a read-receipt; `create_email_draft` / `update_email_draft`
  are **refused** (`read_guidelines_first`) while enforcement is on and the current version has
  not been read within the configured validity window. See [EMAIL.md](EMAIL.md) and the guide
  editor in Settings → "قواعد الرسائل والإرسال".
  Claude reads before drafting; optional `campaignId` and `channel`. Returns the text and
  a version to store with the draft.

### Landing pages
- `get_landing_guide` — the composed **Landing Design Guide** (enabled mandatory/
  recommended/forbidden rules). Claude must read it before creating/updating/publishing a
  landing page; reading records a read-receipt. Returns the text + version.
- `create_landing_page` — create a draft page (`title`, `html`, optional `slug`, `seoTitle`,
  `seoDescription`, `campaignId`). **Refused** (`read_landing_guide_first`) until the guide
  is read. The stored HTML is sanitised on public render.
- `update_landing_page` — edit a page (same gating).
- `publish_landing_page` / `unpublish_landing_page` — toggle public availability at
  `/landing/<slug>`.
- `list_landing_pages` — title, URL, status, views, linked campaign.

### Journey
- `get_journey_actions` — scheduled/pending marketing-journey actions.
- `run_journey_step` — execute a specific journey step.

## Safety rules

- **No direct database access** — MCP tools only, same business logic as the UI.
- **Sending is gated**: an email requires approval **and** recipient eligibility **and**
  being within limits, with an idempotency key and a suppression check.
- **Approval over MCP** is only allowed in `RestrictedAutoSend` campaign mode; otherwise
  the manager approves in the UI.
- **Every** MCP and UI action is written to `OperationLog`.
- **Webhook signatures** (Svix for Resend) are verified before any processing.

## Metric definitions (2027-01-01)

- «رسائل طلعت» is one definition everywhere: dispatched incl.
  bounced/complained; delivered is separate. Reply-rate denominator is
  contacted opportunities. Positive reply rate excludes polite deferrals.
- `get_conversion_report` returns landing + outreach funnels always, with
  definitions and named query errors; `get_campaign_kpis` returns positive
  reply rate, meetings/100, segments, formula cohorts, pre-send data
  quality and measurement health.
- A/B tools report `minPerVariant`/`sampleSufficient`; no winner before
  the computed sample and 95% significance. `get_pipeline_forecast` is an
  estimated-value tally with coverage, weighted hidden below 50% — not a
  forecast.
