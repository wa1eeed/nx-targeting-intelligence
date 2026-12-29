"use client";
import { useState } from "react";
import { Copy, Check, CornerUpLeft, ChevronDown } from "lucide-react";
import { REPLY_INTENT_LABEL, type ReplyIntent } from "@/lib/growth";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SavedReplyItem = { id: string; label: string; body: string; intent: string | null; active: boolean };

/** Saved replies for one inbound reply, best match for its intent first and
 *  open; the rest stay one tap away so the action panel never becomes a wall.
 *  Copy or insert into a draft — the owner edits and sends; nothing sends
 *  itself. */
export function SavedReplies({ replies, intent, draftInitial }: {
  replies: SavedReplyItem[];
  intent: ReplyIntent;
  draftInitial: { toEmail?: string; companyId?: string; opportunityId?: string; subject?: string };
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const ordered = [...replies].filter((r) => r.active).sort((a, b) =>
    (b.intent === intent ? 1 : 0) - (a.intent === intent ? 1 : 0));
  const copy = async (id: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(null), 2000); } catch {}
  };

  if (!ordered.length) {
    return (
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        ما فيه ردود جاهزة مفعّلة. أضف أول رد من «إدارة الردود الجاهزة» أسفل الصفحة.
      </p>
    );
  }

  const visible = showAll ? ordered : ordered.slice(0, 1);
  return (
    <div className="space-y-2">
      <p className="text-xs leading-relaxed text-muted-foreground">
        الأنسب لنيته أولاً. انسخ أو أدرج في مسودة وعدّل قبل الإرسال — ما يُرسل شيء من نفسه.
      </p>
      <ul className="space-y-2">
        {visible.map((r) => (
          <li key={r.id} className={cn("rounded-xl border p-3", r.intent === intent ? "border-primary/50 bg-primary/[0.05]" : "border-border/70 bg-card")}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold">{r.label}</span>
              {r.intent === intent ? (
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-extrabold text-primary">الأنسب لهذا الرد</span>
              ) : r.intent ? (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">{REPLY_INTENT_LABEL[r.intent as ReplyIntent] ?? r.intent}</span>
              ) : null}
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground" dir="auto">{r.body}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <DraftEditor mode="create" initial={{ ...draftInitial, body: r.body }}
                trigger={<Button type="button" size="sm" className="min-h-11"><CornerUpLeft className="size-4" aria-hidden />إدراج في رد</Button>} />
              <button type="button" onClick={() => copy(r.id, r.body)} aria-label={`نسخ رد ${r.label}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                {copied === r.id ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied === r.id ? "نُسخ — الصقه في الرد" : "نسخ"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {ordered.length > 1 ? (
        <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
          <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", showAll && "rotate-180")} aria-hidden />
          {showAll ? "اخفِ بقية الردود الجاهزة" : `بقية الردود الجاهزة (${ordered.length - 1})`}
        </button>
      ) : null}
    </div>
  );
}
