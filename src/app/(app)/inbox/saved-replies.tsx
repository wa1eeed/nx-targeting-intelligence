"use client";
import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { SAVED_REPLIES, REPLY_INTENT_LABEL, classifyReplyIntent } from "@/lib/growth";
import { stripQuotedReply } from "@/lib/reply-classify";

/** Intent badge + saved replies for one inbound reply. Copy only — the owner
 *  pastes, edits and sends; nothing here sends anything. */
export function SavedReplies({ bodyText }: { bodyText: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const intent = classifyReplyIntent(stripQuotedReply(bodyText || ""));
  const ordered = [...SAVED_REPLIES].sort((a, b) =>
    (b.intent === intent ? 1 : 0) - (a.intent === intent ? 1 : 0));
  const copy = async (id: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(null), 2000); } catch {}
  };
  return (
    <div className="mt-3 rounded-xl border border-border/70 bg-muted/20 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold">نية الرد على الأرجح:</span>
        <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-extrabold text-primary">{REPLY_INTENT_LABEL[intent]}</span>
        <span className="text-xs text-muted-foreground">ردود جاهزة للنسخ — عدّلها قبل الإرسال، ما تُرسل من نفسها.</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="ردود جاهزة">
        {ordered.map((r) => (
          <button key={r.id} type="button" onClick={() => copy(r.id, r.text)}
            aria-label={`نسخ رد ${r.label}`}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${r.intent === intent ? "border-primary/60 bg-primary/[0.07] text-primary" : "border-border hover:border-primary/40"}`}>
            {copied === r.id ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied === r.id ? "نُسخ — الصقه في الرد" : r.label}
          </button>
        ))}
      </div>
    </div>
  );
}
