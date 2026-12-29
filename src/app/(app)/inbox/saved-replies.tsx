"use client";
import { useState } from "react";
import { Copy, Check, CornerUpLeft } from "lucide-react";
import { REPLY_INTENT_LABEL, type ReplyIntent } from "@/lib/growth";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";
import { Button } from "@/components/ui/button";

export type SavedReplyItem = { id: string; label: string; body: string; intent: string | null; active: boolean };

/** Saved replies for one inbound reply, from the DB (owner-managed),
 *  best match for the reply intent first. Copy or insert into a draft —
 *  the owner edits and sends; nothing here sends anything. */
export function SavedReplies({ replies, intent, draftInitial }: {
  replies: SavedReplyItem[];
  intent: ReplyIntent;
  draftInitial: { toEmail?: string; companyId?: string; opportunityId?: string; subject?: string };
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const ordered = [...replies].filter((r) => r.active).sort((a, b) =>
    (b.intent === intent ? 1 : 0) - (a.intent === intent ? 1 : 0));
  const copy = async (id: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(null), 2000); } catch {}
  };
  return (
    <div className="mt-3 rounded-xl border border-border/70 bg-muted/20 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold">نية الرد:</span>
        <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-extrabold text-primary">{REPLY_INTENT_LABEL[intent]}</span>
        <span className="text-xs text-muted-foreground">الأنسب لنيته أولاً. انسخ أو أدرج في مسودة رد وعدّل قبل الإرسال — ما يُرسل شيء من نفسه.</span>
      </div>
      {ordered.length ? (
        <ul className="mt-2 space-y-2">
          {ordered.map((r) => (
            <li key={r.id} className={`rounded-lg border p-2.5 ${r.intent === intent ? "border-primary/50 bg-primary/[0.05]" : "border-border/70 bg-card"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold">{r.label}</span>
                {r.intent ? <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">{REPLY_INTENT_LABEL[r.intent as ReplyIntent] ?? r.intent}</span> : null}
                {r.intent === intent ? <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-extrabold text-primary">الأنسب لهذا الرد</span> : null}
                <span className="ms-auto flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => copy(r.id, r.body)} aria-label={`نسخ رد ${r.label}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-bold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                    {copied === r.id ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                    {copied === r.id ? "نُسخ — الصقه في الرد" : "نسخ"}
                  </button>
                  <DraftEditor mode="create" initial={{ ...draftInitial, body: r.body }}
                    trigger={<Button type="button" size="sm" variant="outline" className="min-h-11"><CornerUpLeft className="size-4" aria-hidden />إدراج في رد</Button>} />
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground" dir="auto">{r.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">ما فيه ردود جاهزة مفعّلة. أضف أول رد من «إدارة الردود الجاهزة» أعلى الصفحة.</p>
      )}
    </div>
  );
}
