"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, Megaphone, X, ChevronDown } from "lucide-react";

/** Queue filter bar: free-text search, a campaign picker, and status chips. Filters
 *  are URL-driven (the server reads them), so links stay shareable and the back button
 *  works. */
export function QueueFilters({
  campaigns,
  campaignId,
  q,
  lane,
  isDefaultCampaign,
}: {
  campaigns: { id: string; name: string; status?: string | null }[];
  campaignId?: string;
  q?: string;
  lane?: string;
  /** No filter was given: campaignId is the active contractors campaign. */
  isDefaultCampaign?: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState(q ?? "");

  function build(next: { campaignId?: string | null; q?: string | null }) {
    const params = new URLSearchParams();
    const cid = next.campaignId === undefined ? campaignId : next.campaignId;
    const qq = next.q === undefined ? q : next.q;
    if (cid) params.set("campaignId", cid);
    if (qq) params.set("q", qq);
    if (lane) params.set("lane", lane);
    const qs = params.toString();
    router.push(`/messages${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:flex-wrap">
      <form onSubmit={(e) => { e.preventDefault(); build({ q: text.trim() || null }); }} className="relative flex-1 min-w-0 sm:min-w-[180px]">
        <label htmlFor="queue-search" className="mb-1.5 block text-[13px] font-bold">بحث في الطابور</label>
        <Search className="pointer-events-none absolute right-3 bottom-3.5 size-4 text-muted-foreground" />
        <input
          id="queue-search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="ابحث بالموضوع أو البريد أو الشركة…"
          className="h-11 w-full rounded-[10px] border border-input bg-card ps-9 pe-10 text-base shadow-xs outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25 sm:text-sm"
        />
        {text ? (
          <button type="button" onClick={() => { setText(""); build({ q: null }); }} className="absolute left-0.5 bottom-0.5 inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground" aria-label="مسح البحث">
            <X className="size-3.5" />
          </button>
        ) : null}
      </form>

      <div className="relative w-full min-w-0 sm:w-[260px] sm:shrink-0">
        <label htmlFor="queue-campaign" className="mb-1.5 block text-[13px] font-bold">
          الحملة{isDefaultCampaign ? <span className="font-medium text-primary"> · الافتراضي: المقاولين النشطة</span> : null}
        </label>
        <Megaphone className="pointer-events-none absolute right-3 bottom-3.5 size-4 text-muted-foreground" />
        <select
          id="queue-campaign"
          value={campaignId ?? "__all__"}
          onChange={(e) => build({ campaignId: e.target.value })}
          className="h-11 w-full appearance-none rounded-[10px] border border-input bg-card ps-9 pe-9 text-base shadow-xs outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25 sm:max-w-[260px] sm:text-sm"
        >
          <option value="__all__">كل الحملات</option>
          <option value="__active__">الحملات النشطة فقط</option>
          <option value="__none__">بدون حملة</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>{c.name}{c.status === "Active" ? " · نشطة" : c.status === "Paused" ? " · موقوفة" : ""}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute left-3 bottom-3.5 size-4 text-muted-foreground" />
      </div>

    </div>
  );
}
