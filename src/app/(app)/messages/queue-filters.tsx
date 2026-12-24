"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, Megaphone, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Queue filter bar: free-text search, a campaign picker, and status chips. Filters
 *  are URL-driven (the server reads them), so links stay shareable and the back button
 *  works. */
export function QueueFilters({
  campaigns,
  campaignId,
  q,
  status,
}: {
  campaigns: { id: string; name: string }[];
  campaignId?: string;
  q?: string;
  status?: string;
}) {
  const router = useRouter();
  const [text, setText] = useState(q ?? "");

  function build(next: { campaignId?: string | null; q?: string | null; status?: string | null }) {
    const params = new URLSearchParams();
    const cid = next.campaignId === undefined ? campaignId : next.campaignId;
    const qq = next.q === undefined ? q : next.q;
    const st = next.status === undefined ? status : next.status;
    if (cid) params.set("campaignId", cid);
    if (qq) params.set("q", qq);
    if (st && st !== "all") params.set("status", st);
    const qs = params.toString();
    router.push(`/messages${qs ? `?${qs}` : ""}`);
  }

  const statuses = [
    { key: "all", label: "الكل" },
    { key: "pending", label: "بانتظار الإرسال" },
    { key: "sent", label: "مُرسلة" },
  ];

  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:flex-wrap">
      <form onSubmit={(e) => { e.preventDefault(); build({ q: text.trim() || null }); }} className="relative flex-1 min-w-[180px]">
        <label htmlFor="queue-search" className="mb-1.5 block text-[12px] font-semibold text-muted-foreground">بحث في الطابور</label>
        <Search className="pointer-events-none absolute right-3 bottom-3.5 size-4 text-muted-foreground" />
        <input
          id="queue-search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="ابحث بالموضوع أو البريد أو الشركة…"
          className="h-11 w-full rounded-xl border border-border/80 bg-background/60 pr-9 pl-8 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
        />
        {text ? (
          <button type="button" onClick={() => { setText(""); build({ q: null }); }} className="absolute left-1 bottom-1 inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground" aria-label="مسح البحث">
            <X className="size-3.5" />
          </button>
        ) : null}
      </form>

      <div className="relative">
        <label htmlFor="queue-campaign" className="mb-1.5 block text-[12px] font-semibold text-muted-foreground">الحملة</label>
        <Megaphone className="pointer-events-none absolute right-3 bottom-3.5 size-4 text-muted-foreground" />
        <select
          id="queue-campaign"
          value={campaignId ?? ""}
          onChange={(e) => build({ campaignId: e.target.value || null })}
          className="h-11 w-full appearance-none rounded-xl border border-border/80 bg-background/60 pr-9 pl-8 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25 sm:max-w-[260px]"
        >
          <option value="">كل الحملات</option>
          <option value="__none__">بدون حملة</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute left-3 bottom-3.5 size-4 text-muted-foreground" />
      </div>

      <div>
        <span className="mb-1.5 block text-[12px] font-semibold text-muted-foreground">الحالة</span>
        <div className="inline-flex items-center gap-1 rounded-xl bg-muted/60 p-1">
        {statuses.map((s) => {
          const on = (status ?? "all") === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => build({ status: s.key })}
              className={cn(
                "inline-flex h-11 items-center rounded-lg px-3.5 text-xs font-medium transition-colors",
                on ? "bg-background text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
            </button>
          );
        })}
        </div>
      </div>
    </div>
  );
}
