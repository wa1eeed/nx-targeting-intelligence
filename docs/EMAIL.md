# Email Engine

Outbound email is approval-gated and compliance-aware. Provider: Resend, behind an
`EmailProvider` abstraction (`src/lib/email/provider.ts`) so the provider can change.
Core logic: `src/lib/services/emails.ts`.

## Send pipeline

```
draft ──▶ approve ──▶ eligibility check ──▶ send (Resend) ──▶ delivery tracking
```

1. **Draft** (`create_email_draft` / UI) — status `Draft`. Nothing leaves the system.
2. **Approve** — manager approves in the UI (or Claude only in `RestrictedAutoSend`
   mode). Records `approvedAt` / `approvedBy`.
3. **Eligibility** (`checkEligibility`) — blocks the send if the address is on the
   **suppression list**, the contact channel is ineligible/unsubscribed, the **campaign
   is paused** (either the `sendingPaused` switch or a non-active status —
   Paused/Archived/Draft), or a daily/window limit is exceeded. This runs **at send
   time**, so a message scheduled before a pause is still blocked. A recent-send
   **duplicate guard** prevents a second message to the same address inside a window
   unless it is an intentional follow-up. Journey steps that come due while a campaign
   is paused stay pending and resume on the next tick after it is reactivated.
4. **Send** — dispatched via Resend with a unique **idempotency key** (so a retry never
   double-sends) and a unique `providerMessageId`. At send time the campaign's
   `defaultMedia` / `defaultAttachments` are merged in (unless `inheritCampaignAssets`
   is false), and **merge tags** are resolved. The body is turned into clean HTML
   (`src/lib/sanitize-html.ts`): plain text becomes paragraphs, and an already-HTML body
   passes an **allowlist sanitizer** (keeps `p/br/div/span/a/strong/ul/li/h1-3` +
   `dir/style/href`; drops scripts, event handlers, unsafe URLs). The email is sent
   **two-part** — the HTML plus a plain-text alternative extracted from it. The same
   `normalizeBodyHtml` is the single choke point for the send and every in-app preview,
   so no raw tags or unsafe markup ever reach the recipient or the screen.
5. **Track** — Resend delivery webhooks append to `deliveryEvents` and advance
   `status` through `Sent → Delivered → Opened → Clicked` (or `Bounced` / `Complained`).

## Suppression (permanent do-not-contact)

The `Suppression` table is the permanent block list, keyed by email.

- **Automatic**: on a `bounce` or `complaint` webhook, the address is added to
  suppression and the opportunity's journey is stopped (`applyDeliveryEvent`).
- **Unsubscribe**: a recipient who unsubscribes is added with reason `unsubscribe`.
- **Enforced on every send**: `checkEligibility` refuses any suppressed address, in all
  future rounds, permanently. Claude can check this ahead of time with
  `get_email_eligibility`, so it avoids suppressed addresses during discovery too.

## Compliance — one-click unsubscribe

Every outgoing message carries an unsubscribe mechanism (`src/lib/unsubscribe.ts`):

- A footer link (Arabic + English) is appended to the body.
- **One-click headers** `List-Unsubscribe` and `List-Unsubscribe-Post:
  List-Unsubscribe=One-Click` (required by Gmail/Yahoo bulk-sender rules), so an
  "Unsubscribe" button appears in the recipient's mail client.
- Tokens are **HMAC-signed** (`AUTH_SECRET`), so nobody can unsubscribe another address.
- `POST /api/unsubscribe` handles the one-click; `/unsubscribe` is a public branded
  confirmation page. Either adds the address to suppression permanently.

## Deliverability — sending health

The messages page shows delivery counts and rates. The enforceable stop rule
lives in Settings → **سلامة الإرسال** under the plain title **إيقاف الإرسال
التلقائي إذا ارتفعت الرسائل المرتدة أو الشكاوى**. Every value is owner-editable
there: on/off, scope (all automated messages or first messages to new
addresses only), bounce percentage, recent-day window, minimum sent count,
complaint on/off and percentage, and the repeated-bounce domain rule. The
same panel shows the current numbers, whether sending is stopped, why, and
the next step. Manual owner sends are not stopped by this rule.

## Marketing journey

Automated follow-up sequences defined per campaign — see
[ARCHITECTURE.md](ARCHITECTURE.md#the-marketing-journey-automated-follow-up). Each sent
email records which `journeyStepId` produced it; scheduled upcoming sends are shown
with a live countdown and a full message preview across the messages, opportunity,
campaign, and company views.

## Merge tags

Drafts and journey steps may use `{{company}}`, `{{contact}}`, `{{need}}`, `{{city}}`,
`{{sector}}`. They are stored literally and **resolved at send time** (and in previews),
so a draft reads e.g. "مرحباً مؤسسة نماء للنقل في الرياض…" when sent.

## Message Writing Guide (MCP-enforced)

- A structured, versioned guide (`Setting.writingGuidelines`) governs how Claude writes
  email & WhatsApp messages: **sections** of rules, each typed **mandatory / recommended /
  forbidden**, with an enabled toggle and a channel scope (all/email/WhatsApp). Edited in
  Settings → "قواعد الرسائل والإرسال"; every save bumps the version and is kept in history.
- `getWritingGuidelines({channel, campaignId})` compiles the enabled rules (grouped by
  type) + the campaign's own instructions into the text Claude reads via the
  `get_writing_guidelines` MCP tool, returning the current version.
- **Read-gating:** when enforcement is on, calling `get_writing_guidelines` records a
  read-receipt (`Setting.mcpSettings.guideReadVersion/At`). `create_email_draft` /
  `update_email_draft` refuse with `read_guidelines_first` until the **current** version has
  been read within the configured validity window (default 24h). This guarantees every
  Claude-written draft is produced against the latest rules.
- **Proofreading gate (owner 2026-12-30):** the guide's canonical section
  «التدقيق اللغوي قبل الاعتماد — معتمد 2026-12-30» requires a full
  Arabic+English proofread before approval (no duplicated verbs/words such
  as «شفنا أعجبنا», zero tanween such as «مشروعاً», unified Saudi
  colloquial, RTL bidi preview). `src/lib/proofreading.ts` enforces the
  mechanically checkable classes at draft create (UI/MCP), draft edit and
  approval (all sources, incl. bulk/journey via `approveEmail`), rejecting
  with the offending word named in Arabic. System journey drafts are
  created but cannot be approved until fixed.

## Message layout — activity image first

The activity image is the message introduction: `withMedia` places
image media **before** the body text in the final HTML, and the image
caption is **alt text only** — no visible description under the image
(owner 2027-01-01). Video media renders as a link after the body. The
same `renderEmailHtml` builds the actual sent HTML and every in-app
«شكل الرسالة عند العميل» preview, so preview and send never diverge.

## Signature & templates

- A **platform-managed signature** (`Setting.emailSignature`) is appended to every
  outgoing message for a consistent, professional close.
- **Reference templates** (`Setting.emailTemplates`) UI removed 2027-01-01; data
  dormant, journey-step templates are the sending templates. «تعليمات معتمدة»
  (approved instructions) live inside «قواعد الرسائل والإرسال» in Settings.

## Inbound replies

Inbound mail (Resend Inbound → the same webhook) is recorded as an `EmailMessage` with
`direction = Inbound`, linked to its opportunity, and surfaced as top priority.

- **Resolution.** Each outbound email carries a unique **signed Reply-To** on the inbound
  subdomain — `r-<messageId>-<sig>@<replyDomain>` (`src/lib/reply-token.ts`; `replyDomain`
  set in Settings). The sender's display name is prepended (`NX Solutions <r-…@…>`) so the
  customer sees a friendly name, not the raw token. The webhook decodes the address the
  reply came to and threads to the exact message/opportunity; otherwise it falls back to
  the latest outbound to that sender.
- **Content fetch (metadata-only webhook).** Resend's `email.received` webhook carries
  **only metadata** (from/to/subject/`email_id` + attachment descriptors) — no body or
  attachment bytes. `recordInbound` fetches the full message from the **Receiving API**
  (`src/lib/resend-inbound.ts`: `GET /emails/receiving/{id}?html_format=data_uri`), so the
  reply is stored and shown exactly as the customer wrote it: HTML with **inline images
  embedded as data URIs** (no external fetch), links, and plain text. Real file
  attachments are listed with filename/size and downloaded on demand via
  `/api/inbound/attachment` (re-fetches a fresh signed URL each click, as Resend's expire).
  The inbox renders the body through the shared allowlist sanitizer, which now also permits
  `img`/`table` tags and `data:`/`http(s)` image sources.
- **Classification** (`src/lib/reply-classify.ts`, rules first; Claude can re-review).
  The classifier reads only the customer's **new** text — `stripQuotedReply` removes the
  quoted original first, so our own "إلغاء الاشتراك" footer quoted back in a reply can't
  trigger a false opt-out. Classes: `auto_reply` (automatic/out-of-office/receipt
  acknowledgement — does **not** stop the journey or advance the stage);
  `requested_stop` (**"طلب إيقاف المراسلة"** — a review flag only); `interested`; `other`.
  Auto detection (2027-01-01, after «Automatic reply» + «تأكيد استلام آلي» was missed):
  headers `Auto-Submitted` (≠no) / `X-Autoreply` / `X-Autorespond` / `X-Auto-Response`
  incl. nested Resend payloads, English automatic/automated reply/response subjects,
  Arabic رد آلي/تلقائي + تأكيد/إشعار استلام, and receipt-acknowledgement bodies
  («استلمنا رسالتكم… سيتواصل معكم فريقنا» / "we have received your email… will get
  back") — a human «تم استلام عرضكم… سنتواصل عند الحاجة» stays human. **One human-reply
  definition** (`isHumanReplyEmail`/`humanReplyWhere` in `reply-classify.ts`): every
  counter, funnel, badge, journey-stop check and sticker excludes `auto_reply`;
  reclassifying a mis-detected auto-reply undoes the false stage/journey/holds when no
  other human reply exists (drafts stay drafts, nothing sends).
- **Replies never auto-suppress.** Every human reply (interested / other / even a
  `requested_stop` flag) stops the automated follow-ups and moves the opportunity to
  **Replied** — a `requested_stop` reply gets next action "مراجعة — قد يطلب إيقاف المراسلة"
  for the founder to judge. **Suppression is an explicit opt-out only** — the unsubscribe
  link (One-Click / `/unsubscribe`) or a spam complaint / hard bounce — never guessed from
  reply text. A wrongly-suppressed address can be removed from the do-not-contact list with
  the **×** button in Messages → قائمة المنع (`removeSuppression`).
- **Smart re-classification by Claude.** The keyword rules are only a first pass. Claude
  reads replies over MCP (`get_inbound_emails` returns the stripped text + a `needsReview`
  flag) and sets an accurate class via `classify_inbound_reply`, optionally with a note
  (reasoning + suggested next action) and a suggested reply draft (`setReplyClassification`,
  source `claude`). The inbox then shows a **"✨ راجعه Claude"** badge, the note, and a
  **"ردّ (باقتراح Claude)"** button that pre-fills the draft. This updates the label and
  guidance only — it never sends, suppresses, or changes the opportunity's status.
- **Stopping the journey cancels pending sends.** Whenever a reply (or an opt-out) stops a
  journey, `stopJourney` also **cancels every already-scheduled follow-up** (`JourneyAction`
  rows still `pending`) for that opportunity, and `runJourneyStep` skips any opportunity
  whose `journeyStatus` is no longer `active`. So once a customer replies, the remaining
  automated follow-ups never go out — their whole purpose was to chase a reply.
- **Founder forwarding.** Every reply is forwarded to the founder's configured address
  (Settings → `forwardEmail`) with a link to the opportunity.

## Campaign formula critique and launch gates (2027-01-01)

`docs/CAMPAIGN-FORMULA-CRITIQUE-2027-01-01.md` critiques formula v6
against the live result (657 dispatched, 1 polite negative reply, 0
meetings, 93% generic inboxes, zero-open measurement anomaly). The
writing guide carries the lessons as a canonical section, and
`campaignLaunchGates` (campaign-readiness.ts) warns/blocks before scale:
segment size, one offer/one
pain, proof or explicit none, single CTA, suppression/data quality,
expected bounce, measurement health, kill criteria written pre-launch.
Owner correction 2027-01-01: NO generic-email gate — most companies
publish a generic inbox and it reaches someone in the company; a named
Generic share stays a descriptive segment metric only.
Stage «تم التواصل» advances on actual dispatch with an idempotent
backfill migration; see CHANGELOG 2027-01-01.
