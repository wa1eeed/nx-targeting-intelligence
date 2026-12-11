"use client";
import { useState } from "react";
import { MessageCircle, Copy, Check, Image as ImageIcon, Video, Paperclip, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import type { WaMedia, WhatsappVariant } from "@/lib/services/whatsapp";

function toWaDigits(raw?: string | null): string {
  if (!raw) return "";
  let d = raw.replace(/[^0-9]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0") && d.length === 10) d = "966" + d.slice(1);
  return d;
}

const kindIcon = { image: ImageIcon, video: Video, file: Paperclip } as const;

/**
 * A WhatsApp message generated from the opportunity's own email — same content,
 * WhatsApp tone, merge tags resolved — editable and ready to send via wa.me.
 * Media is listed as tappable links (wa.me can't attach files; attach manually).
 */
export function WhatsAppFromEmail({
  number,
  variants,
  media = [],
  sourceSubject,
}: {
  number?: string | null;
  variants: WhatsappVariant[];
  media?: WaMedia[];
  sourceSubject?: string | null;
}) {
  const [tone, setTone] = useState(variants[0]?.tone);
  const [text, setText] = useState(variants[0]?.text ?? "");
  const [edited, setEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const digits = toWaDigits(number);

  const pickTone = (v: WhatsappVariant) => {
    setTone(v.tone);
    setText(v.text);
    setEdited(false);
  };

  const send = () => {
    if (!digits) return;
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-[#25d366]/25 bg-[#25d366]/[0.04] p-3.5">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1da851]">
        <Sparkles className="size-3.5" />نسخة واتساب جاهزة
        {sourceSubject ? <span className="text-muted-foreground font-normal truncate">· من: {sourceSubject}</span> : null}
      </div>

      {variants.length > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="نبرة الرسالة">
          {variants.map((v) => {
            const active = tone === v.tone && !edited;
            return (
              <button
                key={v.tone}
                type="button"
                onClick={() => pickTone(v)}
                aria-pressed={active}
                className={
                  "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors " +
                  (active
                    ? "bg-[#25d366] text-white"
                    : "border border-[#25d366]/30 text-[#1da851] hover:bg-[#25d366]/10")
                }
              >
                {v.label}
              </button>
            );
          })}
          {edited ? <span className="text-[10px] text-muted-foreground">نصّ معدّل</span> : null}
        </div>
      ) : null}

      <Textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setEdited(true); }}
        rows={7}
        dir="auto"
        aria-label="نص رسالة الواتساب"
        className="text-sm bg-background"
      />

      {media.length ? (
        <div className="space-y-1">
          <div className="text-[11px] text-muted-foreground">الوسائط (مُرفقة كروابط في النص — أرفِق الملف يدويّاً في واتساب لإظهاره كصورة/فيديو):</div>
          <div className="flex flex-wrap gap-1.5">
            {media.map((m, i) => {
              const Icon = kindIcon[m.kind];
              return (
                <a key={i} href={m.url} target="_blank" rel="noreferrer" dir="ltr" className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] hover:border-[#25d366]/40">
                  <Icon className="size-3 text-[#1da851]" />{m.label}
                </a>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        {digits ? (
          <Button type="button" onClick={send} style={{ background: "#25D366" }} className="text-white hover:brightness-110">
            <MessageCircle className="size-4" />افتح واتساب بالرسالة
          </Button>
        ) : (
          <span className="text-[11px] text-muted-foreground">لا رقم واتساب مسجّل.</span>
        )}
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
          {copied ? "نُسخت" : "نسخ النص"}
        </Button>
        {digits ? <span dir="ltr" className="text-[11px] text-muted-foreground">+{digits}</span> : null}
      </div>
    </div>
  );
}
