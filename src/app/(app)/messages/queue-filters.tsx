"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, Megaphone, X } from "lucide-react";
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
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-wrap">
      <form onSubmit={(e) => { e.preventDefault(); build({ q: text.trim() || null }); }} className="relative flex-1 min-w-[180px]">
        <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="ابحث بالموضوع أو البريد أو الشركة…"
          className="w-full rounded-xl border border-border bg-card py-2 pr-9 pl-8 text-sm outline-none transition-colors focus:border-primary/50"
        />
        {text ? (
          <button type="button" onClick={() => { setText(""); build({ q: null }); }} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="مسح البحث">
            <X className="size-3.5" />
          </button>
        ) : null}
      </form>

      <div className="relative">
        <Megaphone className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <select
          value={campaignId ?? ""}
          onChange={(e) => build({ campaignId: e.target.value || null })}
          className="w-full appearance-none rounded-xl border border-border bg-card py-2 pr-9 pl-7 text-sm outline-none transition-colors focus:border-primary/50 sm:max-w-[260px]"
        >
          <option value="">كل الحملات</option>
          <option value="__none__">بدون حملة</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="inline-flex items-center gap-1 rounded-xl bg-muted/60 p-1">
        {statuses.map((s) => {
          const on = (status ?? "all") === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => build({ status: s.key })}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                on ? "bg-background text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
