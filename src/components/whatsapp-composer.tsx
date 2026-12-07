"use client";
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea, Input } from "@/components/ui/input";

function toWaDigits(raw?: string | null): string {
  if (!raw) return "";
  let d = raw.replace(/[^0-9]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0") && d.length === 10) d = "966" + d.slice(1);
  return d;
}

/** Compose a WhatsApp message and open it in WhatsApp Web / the desktop app
 *  (wa.me, text only). An optional link is appended to the text. Files are
 *  attached manually in WhatsApp. */
export function WhatsAppComposer({ number, defaultText = "" }: { number?: string | null; defaultText?: string }) {
  const [text, setText] = useState(defaultText);
  const [link, setLink] = useState("");
  const digits = toWaDigits(number);

  if (!digits) {
    return <p className="text-sm text-muted-foreground">لا يوجد رقم واتساب/جوال مسجّل لهذه الشركة.</p>;
  }

  const open = () => {
    const body = link.trim() ? `${text}\n${link.trim()}` : text;
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(body)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-2.5">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder="اكتب رسالة الواتساب…" />
      <Input value={link} onChange={(e) => setLink(e.target.value)} dir="ltr" placeholder="رابط مرفق (PDF/فيديو/صفحة) — اختياري" className="text-xs" />
      <div className="flex items-center gap-2">
        <Button type="button" onClick={open} style={{ background: "#25D366" }} className="text-white hover:brightness-110">
          <MessageCircle className="size-4" />افتح واتساب بالرسالة
        </Button>
        <span dir="ltr" className="text-[11px] text-muted-foreground">+{digits}</span>
      </div>
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        يفتح واتساب جهازك بالنص جاهزاً للإرسال. الرابط يظهر قابلاً للنقر داخل الرسالة؛ ولإرسال ملف (صورة/فيديو) أرفقه يدويّاً في واتساب.
      </p>
    </div>
  );
}
