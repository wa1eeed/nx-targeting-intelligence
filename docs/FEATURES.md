# Features (page by page)

The app is a right-to-left Arabic interface. On mobile it uses an app-like bottom tab
bar (الرئيسية · الشركات · الفرص · المراسلات · المزيد) with a "More" bottom sheet, plus
notification badges (drafts to review, follow-ups due). On desktop it uses a sidebar.

## Settings — `/settings`
A sectioned settings workspace: a gradient hero with a setup-completion ring, a sticky
scrollspy section index (horizontal chips on mobile), and sections for setup & channel
integrations, business knowledge (the `SettingsForm` Claude reads), the layered writing
library, sending & replies (Resend + signature), the Claude/MCP connector, R2 storage,
diagnostics & security, and a danger zone (data reset).

## Shell — top bar & notifications
Every screen shares a glass top bar with the command/search palette and a **notification
center** (bell + live count). The bell opens a grouped, actionable panel — new customer
replies, drafts awaiting approval, follow-ups due now, imminent automated sends (within
2h), and sending-health alerts — each group and item deep-linking to where it's handled.
The badge reflects real pending work and shrinks as you act on it (no "mark read" state to
manage). `src/lib/services/notifications.ts` + `NotificationBell`. The sidebar/mobile nav
also carry per-section badges (drafts, replies, due follow-ups).

## Command center — `/`
Live KPIs, a signature "open pipeline value" hero, a **realized-revenue strip** (annual
revenue, ARR, won deals + win rate, this-month bookings — shown once a deal is recorded),
and **"ما يحتاج انتباهك اليوم"** — an actionable queue (inbound replies, drafts awaiting
approval, follow-ups due, pending Claude tasks), each linking to the right place. Plus the
funnel snapshot and the latest executive briefing — which now leads with a **rounds
counter** and a **per-round funnel breakdown** (مؤهلة / مُرسل / مفتوح / ردّ for the current
round and recent rounds; a "round" is the window between two briefings). The same briefing
+ a **campaign-scoped** rounds breakdown also appears inside each campaign's Performance
tab. An onboarding checklist appears until setup is complete.

## Targeting

### Companies — `/targeting`
A responsive **card grid** (letter avatar, fit badge, source, filled/empty channel chips,
opportunity count, hover archive/edit/delete, and a data-completeness strip on each card's
bottom edge) with tabs (**All / Qualified / ناقصة التواصل / Archived**) and live counts — the "ناقصة التواصل" tab is the enrichment queue of active companies with
no contact channel at all (no email/phone/WhatsApp), which leave it automatically once a
channel is added;
filters for sector + city (deduplicated from real data), fit, and sort; each row shows
its discovery/campaign source; and one-click **archive/restore** to remove low-value
companies without deleting them. **Bulk actions**: select multiple companies (per-row or
select-all) and bulk archive/restore or add-to-campaign from a sticky action bar.
**Add a company** dialog: company + contact channels (email + country-code mobile) +
source; de-dups by domain/email/mobile and refuses a suppressed email; and when a
campaign is picked, creates the opportunity and schedules the start (now / after a delay
/ a specific time), with the first message written by the founder or left as a task for
Claude.

### Company profile — `/targeting/[id]`
A redesigned premium profile: a hero (cover + avatar + quick actions: email, WhatsApp,
website, maps, socials), a quick-stats strip (opportunities / messages / contacts / fit),
qualification + sales-pipeline side by side, an app-style contacts list (with per-channel
chips), and an inbox-style message history. Company data is editable here.

## Opportunities

### List — `/opportunities`
Opportunities with a stats strip, filters, an outreach-state badge, company links, and a
**CSV export** button. (Companies and the revenue tab export too; all three go through
`/api/export/[kind]` — auth-gated, UTF-8 BOM for Excel, RFC-4180 quoting.)
### Board — `/opportunities/board`
A pipeline (kanban-style) view by status.
### Detail — `/opportunities/[id]`
Context strip + a one-click **status changer** + a **"تسجيل صفقة"** action (product,
value, contract type, close date — money kept as integer halalas, shown in riyals) that
marks the opportunity Won and feeds the funnel's won-value, with a deal summary card +
a **"تسجيل خسارة"** action (marks the opportunity Lost with a structured reason + note,
feeding the win/loss breakdown) + quick-stats + a
smart, status-aware action box, with **Email** and **WhatsApp** journey tabs. The email
tab opens with a **360° status banner** — replied (→ follow-ups stopped, reassurance that
no more messages go out), active (with the exact next-send date), stopped, or finished —
plus a progress bar ("أُرسلت N من M · فُتح X · نُقر Y") and every sent message numbered
N of M; then sent / in-flight / scheduled-with-countdown / drafts, each with its tracking
pipeline and a full preview. The WhatsApp tab offers **tone variants** (from-email / short intro /
follow-up). A **rich timeline** merges activities, correspondence, and email engagement
milestones (delivered / opened / clicked / bounced) at their real event times.

## Campaigns

### List — `/campaigns`, New — `/campaigns/new`, Edit — `/campaigns/[id]/edit`
A grid of campaign cards with counts; a guided create/edit wizard covering targeting
brief, sending policy, default assets, and the marketing journey.
### Detail — `/campaigns/[id]`
A premium hero + action bar and an always-visible six-KPI strip, then the page is
organised into **three top-level tabs** so performance is easy to follow and separate
from configuration:
- **الأداء** — the campaign funnel (full stage ladder) with the email-status breakdown,
  the run log, per-step journey analytics (sent → opened → clicked per step, shown when
  the journey has steps), a **"صفقات الحملة المكسوبة"** card (won deals with values +
  annual total, using the real recorded deal value), and the resulting
  opportunities/companies.
- **الرسائل** — the campaign's full email journey (every message: sent / in-flight /
  scheduled-with-countdown, each with its tracking pipeline).
- **الإعدادات** — the sending-settings summary + mode notice, the run-path, the automated
  journey editor (triggers, delays, auto-send vs. review, per-step text), the campaign's
  default assets, and the targeting brief Claude reads.

## Inbox — `/inbox`
A dedicated inbox for customer replies. Filter chips by classification (all / interested
/ needs-review / requested-stop / auto-reply) with counts, and one card per reply showing
the reply body exactly as the customer wrote it (sanitized HTML — text, links, and inline
images), any **file attachments** (download on demand), its classification badge,
**"رداً على"** the outbound message it answers, the **reply / open-opportunity** actions,
and a **customer context card**
(company link, email and phone LTR, contact, and the linked opportunity with its status,
campaign, and next action). Replies also appear on the opportunity timeline, the company
profile, and the messages page. A nav badge counts recent replies.

## Messages — `/messages`
The email queue in mutually exclusive lanes — every message in exactly one:
**١ يحتاج اعتمادك** (generated drafts awaiting owner approval, with
«اعتماد كل الجاهزة» bulk approve scoped to the campaign filter) →
**٢ معتمدة، ترسل آلياً** (approved, dispatched inside the campaign window
and caps) → **٣ مُرسلة**, plus side lanes **مجدولة لاحقاً** (closings not
yet due; preview-only, auto-send at due if no reply), **محجوبة**,
**ناقصها محتوى**, and **مرتدة/فاشلة** (side lanes hide at zero). The queue
opens on the active contractors campaign by default; «كل الحملات» is an
explicit picker choice. Search + campaign picker are URL-driven. Approval
vs auto-send is a campaign setting asked plainly at create/edit
(«من يقرر إن الرسالة تطلع؟»).
Each message card leads with the company, then subject, recipient, snippet,
a **journey-position strip** («الرسالة N من M · الأولى/متابعة/ختامية»,
sent-so-far count, remaining steps by name — totals vary per
opportunity/campaign as branches fire), and a **labeled lifecycle-dates strip**: the date that matters now first
(«أُرسلت» / «تستحق الإرسال» / «أُنشئت المسودة»), then every other date
named (created, approved, delivered, first opened/clicked, bounced) with
exact Riyadh datetime + Arabic relative label — no bare date can be mistaken
for the send date. Below it the delivery pipeline
(مُرسلة → وصلت → فُتحت → نُقر), activity image, attachments, delivery
events, and the targeting analysis. Also: message preview with resolved
merge tags, a **suppression (do-not-contact) list**, and a
**sending-health** panel (deliverability + bounce/complaint rates). Replies
live in the inbox; the queue links there with a count.

## Follow-ups & scheduling — `/followups`
The merged hub (formerly `/schedule` + `/retarget`, which redirect here): a timeline of
what was sent and what is scheduled (with countdowns), and the **re-targeting** tab.

The re-targeting tab opens with a collapsible **"كيف تعمل إعادة الاستهداف؟"** explainer
(why an opportunity surfaces here and what each action does), then the due journey
steps, then the **"needs follow-up or re-targeting"** list **grouped by reason** —
**باردة** (≥30d, decision needed), **متابعة مستحقّة** (follow-up date passed),
**بانتظار الرد** (≥3d), and **حديثاً** (<3d) — each group color-coded with an icon,
count, and one-line criterion. Every row shows status, priority, the exact reason, and
days since last contact, with one-click actions: **re-target** (Claude draft / ready
template / re-insert into the campaign journey), **follow-up** scheduling by duration,
and **snooze**; plus a "launch for all" that drafts via Claude for the whole list.

## Insights — `/insights`
The merged analytics + funnel page (formerly `/analytics` + `/funnel`, which redirect
here). **الأداء** tab: 30-day activity trend + a campaign-performance table (companies,
opportunities, stage counts, reply rate, pipeline). **القمع** tab: the pipeline value
stats, the conversion funnel with the weakest-transition bottleneck, overall open-age,
and a **per-stage dwell-time** panel (how long opportunities sit in each stage, slowest
highlighted) and an **"أسباب الخسارة"** breakdown (distribution of loss reasons across
Lost opportunities). The funnel now runs the full stage ladder: discovered → opportunities →
qualified → contacted → replied → **meeting** → **quote** → won. **الإيراد والعائد** tab:
annual contract value, MRR/ARR, one-time vs recurring composition, average deal size,
win rate, this-month bookings, a **6-month revenue trend** bar chart, revenue-by-campaign
attribution, and recent wins — all derived from recorded deals (money in halalas, monthly
deals annualized ×12). A CSV export of deals sits at the top.

## TikTok / Social — `/social`
A TikTok-first social workflow: reviewable posts in 9:16 cards with status tabs
(draft / ready / published), an editor (caption + hashtags + slides/video), approval
stages, a connection card (OAuth, account stats, scopes), publishing (inbox draft or
direct post with privacy/interaction options), scheduling, and an account-performance
(analytics) tab. See [INTEGRATIONS.md](INTEGRATIONS.md#tiktok-social-posting--analytics).

## Tasks — `/tasks`, `/tasks/[id]`
Claude's assignment queue and operation log (claim → complete/fail), with detail pages.

## Settings — `/settings`
A **master-detail shell** (NX Admin Hub style): a horizontal pill nav that shows one
section at a time (not one long scroll), over the navy identity. Sections: **Business
knowledge** Claude reads — organised as tabs **الشركة (identity) · ما نقدّمه (offerings,
with a one-line note that they feed Claude's context and auto-suggest an opportunity's
product) · السياسات (qualitative work policies) · الحدود (operational guardrails)**; the
reference-templates section was removed from the UI (owner 2027-01-01; stored
`emailTemplates` data dormant, never deleted; journey-step templates remain).
Inside «قواعد الرسائل والإرسال» sits «تعليمات معتمدة»: AI-proposed instructions
from real outcomes with source/date, applied only after owner approval. Plus the **Message Writing Guide** ("قواعد الرسائل والإرسال" — a structured,
versioned, MCP-enforced rules engine modelled on NX Admin Hub's landing design guide:
sections of rules each typed **mandatory / recommended / forbidden** with an enabled toggle
and a channel scope (all/email/WhatsApp); a version card with per-type counts, a "preview
what Claude reads" dialog, an enforcement toggle + read-validity hours, and full version
history with restore. Composed with each campaign's instructions and read by Claude via
`get_writing_guidelines`; drafting is refused until the current version is read — see
[EMAIL.md](EMAIL.md)), the **Integrations hub** ("التكاملات والقنوات": Resend, TikTok,
WhatsApp, Claude MCP, R2 — each with status), the MCP connector URL + connect steps,
Resend configuration, diagnostics, and a guarded data-reset. Settings also hosts the
**Landing Design Guide** ("قواعد صفحات الهبوط") — a second rules engine (same editor) governing
landing-page design.

## Landing pages — `/landing-pages` (admin) and public `/landing/<slug>`
Native landing pages, authored by Claude over MCP against the **Landing Design Guide**
(read-gated) and reviewed + published from the platform. The **admin section**
("صفحات الهبوط") lists pages with status, views, linked campaign and guide version; you
create a draft (which starts from a **branded, responsive NX skeleton** — hero + benefits
+ CTA + footer — so it is previewable at once), open its public link, publish/unpublish, or
delete. The **public page**
at `/landing/<slug>` renders without authentication — the stored HTML is sanitised
(`sanitizeLandingHtml`: safe structural/text/media tags + `<style>` CSS; scripts, event
handlers and `javascript:` URLs stripped), carries per-page SEO title/description, and
counts views. A **draft** is visible at its URL only to an **authenticated admin**
(a "معاينة مسودة" banner, `noindex`) and 404s for the public — so you can preview a page
before publishing (a "معاينة" button is on each admin row); unknown slugs 404. Slugs are
ASCII-safe (a non-Latin title falls back to a short random slug; a custom English slug can
be set). Each **campaign** can **link** landing
pages (Campaign → Settings → "صفحات الهبوط": attach/detach existing pages, see their public
link and views), so outreach can point at a campaign's page and track its visits. Per-tenant
isolation is a future (SaaS) phase — see [docs/future/SAAS.md](future/SAAS.md).

## Search — `/search` and the ⌘K command palette
Global fuzzy navigation plus live server-side search across **companies, opportunities,
campaigns, and messages** (⌘K / Ctrl+K, the top-bar search button, or a mobile search
icon in the top bar). It matches names (ar/en), domain, sector, **every email channel**,
and **phone/mobile/WhatsApp in any format** (05…, +9665…, or a partial number) — plus a
company's contacts. Results are grouped by type with emails and numbers shown LTR.

## Public
- `/login` — manager sign-in.
- `/unsubscribe` — public one-click unsubscribe confirmation (see [EMAIL.md](EMAIL.md)).
