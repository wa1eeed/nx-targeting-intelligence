// First-pass reply classification with simple rules (Claude can re-review later).
// Keep conservative: only "auto_reply" avoids stopping the journey, and only clear
// opt-out language triggers "requested_stop".

export type ReplyClass = "auto_reply" | "requested_stop" | "interested" | "other";

export const REPLY_CLASS_LABEL: Record<ReplyClass, string> = {
  auto_reply: "رد آلي (خارج المكتب)",
  requested_stop: "طلب التوقف",
  interested: "مهتم",
  other: "رد — يحتاج مراجعة",
};

function headerVal(raw: any, name: string): string {
  const h = raw?.headers;
  if (!h) return "";
  if (Array.isArray(h)) {
    const found = h.find((x: any) => String(x?.name || "").toLowerCase() === name.toLowerCase());
    return String(found?.value || "");
  }
  if (typeof h === "object") {
    for (const k of Object.keys(h)) if (k.toLowerCase() === name.toLowerCase()) return String((h as any)[k] || "");
  }
  return "";
}

export function classifyReply(opts: { subject?: string; body?: string; raw?: any }): ReplyClass {
  const raw = opts.raw || {};
  const autoSubmitted = headerVal(raw, "auto-submitted").toLowerCase();
  const autoResponse = headerVal(raw, "x-autoreply") || headerVal(raw, "x-autorespond") || raw?.autoReply;
  const text = `${opts.subject || ""}\n${(opts.body || "").replace(/<[^>]+>/g, " ")}`.toLowerCase();

  if ((autoSubmitted && autoSubmitted !== "no") || autoResponse) return "auto_reply";
  if (/out of office|auto[\s-]?reply|autoreply|vacation|على إجازة|خارج المكتب|رسالة تلقائية|رد تلقائي|سأعود/i.test(text)) {
    return "auto_reply";
  }
  if (/unsubscribe|do not contact|stop sending|remove me|إلغاء الاشتراك|لا ترسل|أوقف الرسائل|توقّف عن|لا نرغب|الرجاء التوقف|إزالة بريد/i.test(text)) {
    return "requested_stop";
  }
  if (/interested|send (a )?quote|schedule|book a call|مهتم|نرغب|عرض سعر|أرسل التفاصيل|اتصل بنا|حدّد موعد|مكالمة|نعم/i.test(text)) {
    return "interested";
  }
  return "other";
}
