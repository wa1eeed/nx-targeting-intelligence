"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { SEARCH_DEBOUNCE_MS } from "@/lib/auto-filter";
import { Search, Megaphone, X, ChevronDown, LayoutGrid } from "lucide-react";

/** Queue toolbar (owner 2026-12-29 declutter): ONE row — search, campaign
 *  picker and the «عرض حسب الحملة» view switch merged into it, no labels
 *  stacked above fields, no separate toggle row above. Filters are
 *  URL-driven (the server reads them), so links stay shareable and the
 *  back button works. */
export function QueueFilters({
  campaigns,
  campaignId,
  q,
  tab,
  filter,
  isDefaultCampaign,
}: {
  campaigns: { id: string; name: string; status?: string | null }[];
  campaignId?: string;
  q?: string;
  tab?: string;
  filter?: string;
  /** No filter was given: campaignId is the active contractors campaign. */
  isDefaultCampaign?: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState(q ?? "");
  const [pending, start] = useTransition();
  const first = useRef(true);

  function build(next: { campaignId?: string | null; q?: string | null }) {
    const params = new URLSearchParams();
    const cid = next.campaignId === undefined ? campaignId : next.campaignId;
    const qq = next.q === undefined ? q : next.q;
    if (cid) params.set("campaignId", cid);
    if (qq) params.set("q", qq);
    if (tab) params.set("tab", tab);
    if (filter && filter !== "all") params.set("filter", filter);
    const qs = params.toString();
    start(() => router.replace(`/messages${qs ? `?${qs}` : ""}`, { scroll: false }));
  }

  // Search applies itself while typing (debounced) — no Enter needed.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (text.trim() === (q ?? "")) return;
    const t = setTimeout(() => build({ q: text.trim() || null }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center" aria-busy={pending || undefined}>
      <form onSubmit={(e) => { e.preventDefault(); build({ q: text.trim() || null }); }} className="relative min-w-0 flex-1">
        <label htmlFor="queue-search" className="sr-only">بحث في الطابور</label>
        <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          id="queue-search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="ابحث بالموضوع أو البريد أو العميل المحتمل…"
          className="h-11 w-full rounded-[10px] border border-input bg-card ps-9 pe-12 text-base shadow-xs outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25 sm:text-sm"
        />
        {text ? (
          <button type="button" onClick={() => { setText(""); build({ q: null }); }} className="absolute left-0.5 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" aria-label="مسح البحث">
            <X className="size-4" />
          </button>
        ) : (
          <span className="pointer-events-none absolute left-0.5 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center text-muted-foreground" aria-hidden>
            {pending ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Search className="size-4" />}
          </span>
        )}
      </form>

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:w-[240px] sm:flex-none">
          <label htmlFor="queue-campaign" className="sr-only">
            الحملة{isDefaultCampaign ? " · الافتراضي: المقاولين النشطة" : ""}
          </label>
          <Megaphone className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <select
            id="queue-campaign"
            value={campaignId ?? "__all__"}
            onChange={(e) => build({ campaignId: e.target.value })}
            title={isDefaultCampaign ? "الافتراضي: المقاولين النشطة" : undefined}
            className="h-11 w-full appearance-none rounded-[10px] border border-input bg-card ps-9 pe-9 text-base shadow-xs outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25 sm:text-sm"
          >
            <option value="__all__">كل الحملات</option>
            <option value="__active__">الحملات النشطة فقط</option>
            <option value="__none__">بدون حملة</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.status === "Active" ? " · نشطة" : c.status === "Paused" ? " · موقوفة" : ""}
                {isDefaultCampaign && c.id === campaignId ? " · الافتراضي" : ""}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>

        <Link
          scroll={false}
          href="/messages?view=campaigns"
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <LayoutGrid className="size-4" />
          عرض حسب الحملة
        </Link>
      </div>
    </div>
  );
}
