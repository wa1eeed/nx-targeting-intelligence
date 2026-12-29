/**
 * REMOVED (owner, 2026-12-29): the in-page strip «الرسائل / المتابعة
 * والمواعيد / ردود العملاء» duplicated the sidebar (which already carries
 * these pages with their counters) and distracted from each page's own
 * work. Navigation between these pages lives in the sidebar / bottom nav
 * only — one source, counters included.
 *
 * This stub renders nothing so the remaining call sites (inbox, followups)
 * keep compiling until they drop the import; the strip is gone from all
 * three pages at once. Do not reintroduce in-page navigation tabs that
 * repeat the sidebar anywhere in the platform.
 */
export function OutreachTabs(_props: { active: "messages" | "followups" | "inbox" }) {
  return null;
}
