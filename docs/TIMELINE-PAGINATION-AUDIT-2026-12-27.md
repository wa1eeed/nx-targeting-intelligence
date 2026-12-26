# Timeline clarity + pagination audit — 2026-12-27

Owner screenshot: timeline showed «قادمة 0» while the live panel showed
26 «مجدولة لاحقاً» closings. Root cause: «قادمة» counted only manual
opportunity reminders (`followupAt`); automated journey messages were not
queried by the timeline at all.

## Timeline now (three named groups, counts never summed)
1. **Manual follow-ups** (due / upcoming): opportunity reminders, owner's
   decision, active-or-no-campaign scope, `ACTIVE_STATUSES` (tab badge
   aligned — it previously included OnHold).
2. **Automated «مجدولة لاحقاً»**: `queueLaneWhere("scheduled_later")`,
   Active unpaused campaigns only — identical scope to the live-status
   panel and `/messages?lane=scheduled_later&campaignId=__active__`, so
   the 26 agree everywhere. Split named: closings vs owner-deferred;
   unstamped (no holdUntil) counted with a warning, never given a date.
   Frozen/paused campaign messages never appear and have no send date.
3. **Sent history**: dispatched (`sentAt` set), all campaigns, labelled
   as including bounced — a history, not a queue.

Each list paginates independently (10/page, distinct params
`duePage/upcomingPage/autoPage/sentPage`, tab preserved, pages clamp).

## Pagination audit (all user-facing lists)
Already paginated: messages queue, inbox, opportunities, targeting/companies.
Newly paginated in this change: timeline 4 lists, retarget (grouped order
preserved, group headers show true totals) + journey-due, unified queue +
frozen counter, campaigns (12), landing pages (12) + captured leads (20),
TikTok posts (24), tasks lane (25) + operations log (20), suppression list
(25). `Pagination` gained `paramName` so lists sharing a page never fight
over `?page=`; `paginate/clampPage` clamp stale page links to the last page.

Intentional previews (labelled, not silent caps): dashboard top lists,
opportunities board (100 by priority, labelled, rest in list view), search
(first 25 per group, labelled), campaign/opportunity/company detail
sub-lists (recent emails/activities), notifications bell, settings
activity-image candidates. Deferred: per-column board pagination and
detail-page sub-list pagination — documented here as deferred, not done.

## Card message preview
Follow-up (timeline due/upcoming), retarget and journey-due cards show
«معاينة آخر رسالة» / «معاينة القادمة» — the exact recipient view via the
existing MessagePreview/renderEmailHtml. Previews fetch only for the
rendered page's opportunities, never a whole backlog.

## Ordering, typography, sidebar, inbox
- Nav order = daily decision flow: command centre → messages → inbox →
  followups → opportunities → companies → campaigns → settings; tools
  secondary. Mobile tabs: القيادة/المراسلات/الوارد/المتابعات + المزيد.
- Sidebar type scale: primary 15px/1.45, hints 12px, secondary 14px,
  44px targets, focus rings, `aria-current`, scrollable nav.
- Arabic typography: removed negative letter-spacing (breaks connected
  Arabic letterforms) from headings/badges/buttons; heading line-height
  1.35; pretty wrapping; bidi isolation for LTR runs.
- Inbox: triage strip first (open / interested-open / review-open /
  requested-stop) with counts matching their open-state destinations
  (`open_<class>` counts), exact labelled received time, result-count
  sentence, larger filter chips with `aria-current`.

## Inbox reply scenarios (audited same day)
- **requested_stop**: classifier flags opt-out language in the customer's new
  text only (quoted footer stripped). Journey stops (any human reply),
  opportunity → Replied with review next-action, reply button removed.
  The address is NOT auto-suppressed from reply text (false-positive guard);
  suppression happens via unsubscribe link, spam complaint, or the owner's
  new confirmed «إضافة لقائمة المنع» button on the card. The old warning
  falsely claimed the address was already suppressed — corrected.
- **other (يحتاج مراجعة)**: classifier could not decide; journey already
  stopped, reply allowed, card now explains the scenario and that
  reclassification alone neither suppresses nor sends. Claude re-review via
  MCP (`needsReview`) remains the deeper pass.
- **auto_reply**: journey not stopped (continue or defer per owner setting),
  no reply button. **interested**: reply with Claude suggestion when present.

## Inbox boxes + toasts (owner, same day)
- Archive/trash: `_archivedAt/_trashedAt` in raw JSON, one box per reply
  (trash > archive > inbox), tab counts match lists, class counts are
  inbox-box scope. Archive → restore to inbox or move to trash. Trash →
  restore to inbox, delete one permanently (confirmed), or empty trash
  (confirmed, count named). Permanent delete refuses non-trash rows in the
  service, not just the UI. Button order: reply/suppress, opportunity,
  done, archive/restore, trash/delete last, reclassify secondary.
- Toasts: top of page (safe-area aware), auto-dismiss exactly 3s, 44px close.
- Sounds: WebAudio-synthesized subtle cues (sent/received/reply/success/
  alert/info) on flash toasts, wording-mapped; mute + previews in Settings
  «الأصوات والتنبيهات» (per-browser localStorage). No audio files.
