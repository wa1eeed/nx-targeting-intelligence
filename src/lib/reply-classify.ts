// First-pass reply classification with simple rules (Claude can re-review later).
// Keep conservative: only "auto_reply" avoids stopping the journey, and only clear
// opt-out language triggers "requested_stop".

export type ReplyClass = "auto_reply" | "requested_stop" | "interested" | "other";

export const REPLY_CLASS_LABEL: Record<ReplyClass, string> = {
  auto_reply: "رد آلي (خارج المكتب)",
  requested_stop: "طلب إيقاف المراسلة",
  interested: "مهتم",
  other: "رد — يحتاج مراجعة",
};

/** Strip the quoted original message from a reply, so classification reads ONLY the
 *  customer's new text — not our own footer (which contains "إلغاء الاشتراك") echoed
 *  back inside their quote. Without this, a friendly reply that quotes our email would
 *  be mis-read as an opt-out and the address wrongly suppressed. */
export function stripQuotedReply(body: string): string {
  let t = body || "";
  // Cut at the earliest quoted-history marker (Gmail/Outlook, Arabic + English).
  const markers: RegExp[] = [
    /\n[ \t]*On .+?wrote:/is, // Gmail EN: "On <date> <name> wrote:"
    /\n[ \t]*في .+?كتب[^:\n]*:/is, // Gmail AR: "في <date> كتب <name>:"
    /\n[ \t]*بتاريخ .+?كتب[^:\n]*:/is,
    /\n-{2,}\s*Original Message\s*-{2,}/i,
    /\n-{2,}\s*الرسالة الأصلية\s*-{2,}/i,
    /\n_{5,}/, // Outlook separator line
    /\nFrom:[ \t].+\n(Sent|To):[ \t]/i, // Outlook header block
    /\nمن:[ \t].+\n(إلى|المرسل):/i,
  ];
  let cut = t.length;
  for (const re of markers) {
    const m = t.match(re);
    if (m && m.index != null && m.index < cut) cut = m.index;
  }
  t = t.slice(0, cut);
  // Drop any remaining quoted lines ("> …").
  t = t
    .split("\n")
    .filter((l) => !/^\s*>/.test(l))
    .join("\n");
  return t.trim();
}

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
  // Classify the customer's NEW text only — strip HTML then the quoted original, so our
  // own "إلغاء الاشتراك" footer quoted back in their reply can't trigger a false opt-out.
  const newText = stripQuotedReply((opts.body || "").replace(/<[^>]+>/g, " "));
  const text = `${opts.subject || ""}\n${newText}`.toLowerCase();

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
