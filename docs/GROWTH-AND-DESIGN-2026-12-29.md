# Growth features + design system v2 — 2026-12-29

Owner order: apply the Brevo-inspired proposals by priority, improving UX with
each feature, section by section with a quality gate, then a radical platform
design pass. Concepts were borrowed, not copied. Live campaign safety: formula
v5, limits, send window and approval modes are unchanged; A/B is off by
default; interest alerts create tasks only (no auto WhatsApp/email).

## Built (all buildable items, in priority order)

1. **A/B inside the journey** — per email step, off by default, deterministic
   assignment per opportunity+step (`abAssign`), variant B subject/body, split
   %, results panel on the campaign page judged on reply then click after 30
   sent per variant. Additive nullable `EmailMessage.abVariant` + migration
   `20261229040000_ab_variant` (runs on deploy via `start:prod`).
2. **Interest score + hot alert** — one definition (`interestScore`: reply,
   click, repeated opens, recency decay, bounce/complaint stop). Hot companies
   panel on `/followups` with call/WhatsApp/open actions; a click/open that
   turns a company hot creates one idempotent urgent task per day.
3. **Multichannel journey steps** — step channel email/call/WhatsApp/LinkedIn.
   Non-email steps create one owner task with a ready script/draft and an
   activity marker; the platform never sends on those channels itself.
4. **Company timeline + stop-all-on-reply** — merged timeline on the company
   page (activities + all emails/replies across opportunities, A/B tag shown);
   one human reply now stops every active journey of the company.
5. **Deliverability center** — last-30-days sent/delivered/bounced/complained/
   suppressed with safety thresholds, above the existing Resend domain/DNS
   records in Settings.
6. **Reply inbox** — existing unified inbox + classification kept; added
   intent detection (price/meeting/details/not-now/not-interested/has-solution)
   and saved replies in Saudi register, copy-only, best match first.
7. **Light pipeline** — existing board kept; added weighted forecast strip
   (reply 30%, meeting 50%, quote 70%), next action and follow-up date on cards.
   Meeting booking stays owner-led via saved reply + follow-up date (no fake
   calendar integration).
8. **Visual journey builder** — visual step map in the editor (trigger →
   channel → A/B, stop rule shown) + sector templates (contractors, clinics)
   that load as editable steps; nothing saves/sends until «حفظ المسار».
   A drag-and-drop canvas is deferred (see below) — the map + templates cover
   the decision need without a heavy editor.
9. **Web tracking / forms / nurture** — existing landing views, lead capture
   and conversion % kept; a consented lead now creates an immediate follow-up
   task (nurture step 1). No outbound auto-send from the public form.
10. **Saudi triggers** — pure evaluation (CR/license expiry window, tender
    match, new branch) + signed incoming webhook `POST /api/webhooks/incoming`
    (`ISALES_WEBHOOK_SECRET`, HMAC-SHA256) that records trigger facts on the
    company timeline. Owner scope: triggers run only on data already in
    iSales, manual entry, or the incoming webhook — every rule/event carries
    its source explicitly (existing/manual/webhook).
11. **Webhooks / MCP** — incoming signed webhook above, outgoing signed
    dispatch helper, and read-only MCP tools `get_hot_companies`,
    `get_ab_results`, `get_deliverability`.
12. **Phone** — click-to-call / WhatsApp links everywhere through one helper
    (`callLink`/`whatsappLink`); completed below with a provider adapter +
    CallLog (demo until the owner's SIP line is wired).

## Complete backend (same day, owner rejected the first pass as partial)

The 12 items above were completed as a full backend layer — schema +
additive migration, services, server actions, admin/public APIs, MCP tools
with a new owner-gated `allowGrowthWrites` permission, and logic + DB
integration tests (217/217). Contracts for the UI teams:
`docs/COMPLETE-GROWTH-CONTRACTS.md`. Highlights: A/B z-test significance +
suggested winner + apply-winner (loser stops, existing messages untouched);
interest factors in Arabic + in-platform notifications; channel tasks with
due/snooze/complete/cancel and a unified stop rule; deliverability periods
7/30/90 + 30-day trend + real SPF/DKIM/DMARC DNS checks with Arabic fixes;
SavedReply CRUD + reply-intent correction + inbox intent search + next-task
linking; pipeline stage moves with activity + explained forecast; booking
(settings, public link, timezone slots, conflict prevention, reminder task,
swappable CalendarSync with demo mode); journey validation with Arabic
errors + pure simulation + step add/remove/reorder; consented subscribers
with double opt-in, page-visit UTM tracking, separate nurture exiting on
reply/booking, conversion reports; trigger rules with explicit source
(existing/manual/webhook) converting to task/opportunity; outgoing webhooks
with delivery log + backoff retries + test send; Brevo/HubSpot/Zoho
connectors (encrypted secrets, demo mode, interested-only sync); phone
provider adapter with CallLog timeline (demo until the owner's SIP line).
WhatsApp: manual task + ready text + wa.me link stays the default; a
swappable provider layer sits behind it — Meta WhatsApp Cloud API direct on
NX's account primary (Meta fees only, no intermediary subscription),
360dialog as ready alternative — with explicit opt-in, 24h window/template
rules, template registry, message/delivery log via signed Meta webhook.
Default disabled; no subscription, number activation, or real sending
without the owner's decision and account credentials.

## Deferred (explicitly not done)

- Live Saudi telephony provider wiring (owner will provide a SIP line;
  adapter + demo + CallLog built), live calendar provider wiring (adapter +
  demo built), WhatsApp live activation (provider layer built, disabled by
  default pending owner decision/credentials).
- Drag-and-drop journey canvas; full email editor; landing builder; dedicated
  IP infrastructure — deliberately not built (commodity elsewhere).

## Design system v2 (radical pass, identity unchanged)

- Information architecture: three nav groups only — «شغل اليوم» (home, messages,
  replies, follow-ups), «البيع» (opportunities, companies, campaigns),
  «النمو والأدوات» (insights, landing pages, TikTok, tasks, settings). One nav
  definition feeds sidebar, mobile bottom bar and command palette.
- Tokens in `globals.css`: page/section spacing, surface levels, type scale,
  44px touch token; shared utilities (`.page-rhythm`, `.section-title`,
  `.caption`, `.kpi-value`, `.touch`, table rhythm/hover).
- Shell: 1440px content measure, consistent page padding rhythm; PageHeader
  with display type token and section divider on every page.
- Kept: NX navy/teal identity, Tajawal, light surfaces, RTL, visible keyboard
  focus, reduced-motion, AA muted text, 44px targets, Radix/lucide components.
- Section gate: each feature section was checked for hierarchy, Saudi copy,
  RTL, mobile/desktop layout classes, touch targets, focus, empty/error states
  and counter consistency before moving on. Visual screenshot verification
  needs the owner's deploy (no local DB/prisma client in the build sandbox);
  the owner's visual verdict is acceptance.

## Core routing note

NX Engineering Core orchestration `aa4634af-7cd0-44ee-8b25-0ed6c8dd3083`
(enterprise flow, isales) plus manual expert tasks (technical-lead,
backend/frontend/qa/documentation/ui-ux). `nx_work_claim` returned
filter_mismatch for this provider, so stages were executed by one executor in
expert roles and recorded on the manual tasks — not an independent team.

## Outreach UI completion (2026-12-29, feat/complete-growth)

Sections completed against `docs/COMPLETE-GROWTH-CONTRACTS.md`, each with a
function + UX + empty/error + mobile + 44px + AA + RTL + plain Saudi copy
gate, verified on the live demo environment (desktop + mobile screenshots):

1. **Followups** — hot board (`components/outreach/hot-board.tsx`): ranked,
   searchable/filterable, score factors with points, dated last event with
   meaning, suggested next step, call/manual-WhatsApp/opportunity/company.
   Channel tasks (`channel-tasks-panel.tsx` + `channel-tasks.tsx`):
   overdue/today/upcoming, channel/status filters with matching counts,
   ready text + copy, manual link, complete/snooze/cancel with reasons.
2. **Inbox** — intent chips with counts using one effective-intent definition
   (saved `replyIntent`, else classified — chips, filter and cards agree),
   intent correction per reply, DB saved replies best-first with copy/insert
   and a full CRUD manager, link to next task with channel/due.
3. **Opportunities/board** — explained weighted forecast table by stage;
   cards show value/next step/due (overdue in red, missing value/step/date
   called out), inline next-step/date edit, drag + select move with outcome
   capture and success feedback. Booking panel: settings + weekly hours +
   public link + bookings list + cancel (no auto confirmation email).
4. **Company** — interest summary with factors and counts, log-a-call, and a
   unified filterable timeline including call logs and WhatsApp messages;
   company stop/resume with reason was already present and stays.
5. **Campaign journey + A/B** — visual builder (drag/button reorder,
   duplicate, templates, simulation, exit rule per step), pre-save Arabic
   validation blocking bad saves client- and server-side; A/B per email
   step OFF by default with split control and side-by-side preview; live
   per-step verdicts with significance, suggested winner, apply-winner
   (force only with explicit confirmation).

Deferred, honestly: none inside these sections. WhatsApp remains manual
(wa.me) until the owner enables a provider; A/B results need real sends to
reach significance. Surface tests: `tests/outreach-ui-surface.test.ts`.

## Settings, integrations, landing & public pages UI (2026-12-29, feat/complete-growth)

Sections completed against `docs/COMPLETE-GROWTH-CONTRACTS.md`, each gated
(function + empty/error/success + mobile + 44px + AA + RTL + plain Saudi
copy) and screenshot-verified desktop + mobile on the demo environment
(`~/workspace/isales-qa-shots/settings-growth/`). New components live in
`src/components/settings-growth/`; settings gained seven tabs.

1. **Deliverability center** (`#deliverability`) — alerts, 7/30/90-day
   periods with bounce/complaint rate bars against watch/danger limits
   (2/5%, 0.1/0.3%), suppression counts, 30-day daily trend chart + data
   table, live SPF/DKIM/DMARC DNS checker (domain + selectors) with
   per-check status, record, and step-by-step Arabic fix guidance, plus the
   existing Resend domains/records card (moved here from Sending).
2. **Saudi triggers** (`#triggers`) — rule CRUD + enable/disable + evaluate
   now, evaluation schedule (interval, last/next), action task/opportunity,
   manual fact entry per company, recent events with conversion state.
   Every rule and event shows its source explicitly (existing / manual /
   webhook); copy states no live external registry/tender source exists.
3. **Webhooks** (`#webhooks`) — outgoing endpoint CRUD (https enforced,
   secret shown once at creation, masked after), test send, delivery log
   with status filter, attempts, next retry and backoff explanation;
   incoming signed webhook documented in-UI with request example, event
   types, and a Node HMAC signing example.
4. **CRM connectors** (`#connectors`) — Brevo/HubSpot/Zoho: demo/live mode
   (demo default, clearly labelled, sends nothing), masked secret state,
   connection test, interested-only sync (hot/warm, cap 50), last
   test/sync/error.
5. **Phone** (`#phone`) — provider settings (demo/live, caller ID, SIP
   fields, masked secret), connection test, log-a-call with outcome
   (follow-up task auto-created for callback/not-now/interested/meeting),
   duration, summary, next action, optional transcript; call log with
   outcome/status/follow-up and expandable transcript.
6. **WhatsApp** (`#whatsapp`) — explicit owner-decision warning banner;
   manual default (task + ready text + wa.me works now), Meta Cloud API
   primary on NX's account, 360dialog alternative, provider disabled by
   default, masked secrets, connection test, templates with statuses +
   create/sync, opt-in registry with immediate stop on cancel, message log
   with delivery states. No activation, number, or send happens from QA.
7. **Landing forms/nurture/conversion** (`/landing-pages`) — conversion
   funnel 7/30/90 (visits → leads → confirmed subscribers → bookings) with
   UTM campaign breakdown, public subscribe form link with consent +
   double opt-in rules stated, subscribers with status counts, search/
   filter, nurture step/exit state, recent page visits linked to
   company/contact/subscriber with UTM.
8. **Public booking** (`/booking/[slug]`) — real slots from settings
   (weekly hours, duration, buffer, notice, horizon, timezone), day +
   time picker, booker details, clear confirmation with cancel, full and
   error states (slot-taken refreshes availability), mobile-first RTL
   44px. Booking settings + upcoming bookings + cancel in Settings
   (`#booking`). **Public subscribe** (`/subscribe`) with explicit consent
   checkbox (refused without it) and double opt-in pending state;
   `/subscribe/confirm?token=` confirmation landing with clear
   success/expired states. Confirm token is never displayed on the form.
9. **Middleware** — `/api/booking`, `/api/subscribers`, `/api/page-visits`
   added to `PUBLIC_PATHS` per contract, plus `/booking` and `/subscribe`
   so the public pages themselves are reachable anonymously (verified:
   anonymous 200, full book → confirm → cancel and consent-gated
   subscribe flows exercised in the demo browser).

Safety: no real send, number activation, or subscription was performed;
secrets are masked after save everywhere; WhatsApp stays manual until the
owner enables a provider with his own account data.

## Completion verification (final gate, 2026-12-29)

All twelve points plus the WhatsApp provider layer are complete in code and UI,
section by section, each screenshot-gated desktop + mobile against a local
Postgres demo (12 companies, 77 emails). Final checks: 223/223 tests,
typecheck clean, production build succeeds, final screenshot pass over the
main surfaces with counters reconciling to demo data (inbox 5 replies).
External activation only remains owner-gated: Meta WhatsApp account/number,
SIP phone line, calendar connection. Saudi registry/tender live data is out
of scope by owner decision; triggers run on existing/manual/webhook data
with the source shown on every rule and event.
