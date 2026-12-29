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
    company timeline. Live registry/tender feeds are partner data — deferred.
11. **Webhooks / MCP** — incoming signed webhook above, outgoing signed
    dispatch helper, and read-only MCP tools `get_hot_companies`,
    `get_ab_results`, `get_deliverability`.
12. **Phone** — click-to-call / WhatsApp links everywhere through one helper
    (`callLink`/`whatsappLink`), the single switch point for a future Saudi
    cloud-PBX. Saudi number/9200, recording and Arabic transcription need a
    partner account — deferred, not claimed.

## Deferred (explicitly not done)

- Saudi telephony partner (local/9200 number, IVR, recording, Arabic
  transcription) and WhatsApp BSP sending — integration points built only.
- Live Saudi registry/tender data feeds for triggers (webhook intake ready).
- Drag-and-drop journey canvas; full email editor; landing builder; dedicated
  IP infrastructure — deliberately not built (commodity elsewhere).
- Calendar-sync meeting booking (needs owner calendar connection decision).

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
