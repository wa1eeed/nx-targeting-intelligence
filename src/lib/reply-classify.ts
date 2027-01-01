// First-pass reply classification with simple rules (Claude can re-review later).
// Keep conservative: only "auto_reply" avoids stopping the journey, and only clear
// opt-out language triggers "requested_stop".

export type ReplyClass = "auto_reply" | "requested_stop" | "interested" | "other";

export const REPLY_CLASS_LABEL: Record<ReplyClass, string> = {
  auto_reply: "رد آلي",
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
  // Headers may sit at raw.headers (flat webhook) or nested under the Resend
  // received-email payload (raw.received.headers / raw.webhook.headers).
  for (const h of [raw?.headers, raw?.received?.headers, raw?.webhook?.headers, raw?.data?.headers]) {
    if (!h) continue;
    if (Array.isArray(h)) {
      const found = h.find((x: any) => String(x?.name || x?.key || "").toLowerCase() === name.toLowerCase());
      if (found) return String(found?.value || "");
    } else if (typeof h === "object") {
      for (const k of Object.keys(h)) if (k.toLowerCase() === name.toLowerCase()) return String((h as any)[k] || "");
    }
  }
  return "";
}

/** Normalise Arabic for pattern matching: strip diacritics/tatweel, unify
 *  hamza/alef forms and ة/ه, ى/ي — so «تأكيد استلام آلي» and spelling
 *  variants match one pattern. */
function normalizeAr(s: string): string {
  return s
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

/** Human-reply definition, ONE place (2027-01-01): a reply counts as a real
 *  human reply everywhere (counters, funnel, journey stop, sticker) unless
 *  it is classified auto_reply. Unclassified legacy rows count as human. */
export const HUMAN_REPLY_CLASSIFICATIONS = ["interested", "other", "requested_stop"] as const;
export function isHumanReplyClassification(cls: string | null | undefined): boolean {
  return cls !== "auto_reply";
}
export function isHumanReplyEmail(e: { direction?: string | null; raw?: any }): boolean {
  return e.direction === "Inbound" && isHumanReplyClassification(e.raw?._classification ?? null);
}
/** Prisma where-fragment for human replies. JSON-path NOT on a missing key is
 *  SQL NULL in Postgres, so match AnyNull (missing/null) OR a known human
 *  class — never a bare NOT. Caller supplies Prisma.AnyNull to keep this
 *  module dependency-free. */
export function humanReplyWhere(anyNull: unknown): Record<string, unknown> {
  return {
    OR: [
      { raw: { path: ["_classification"], equals: anyNull } },
      ...HUMAN_REPLY_CLASSIFICATIONS.map((c) => ({ raw: { path: ["_classification"], equals: c } })),
    ],
  };
}

export function classifyReply(opts: { subject?: string; body?: string; raw?: any }): ReplyClass {
  const raw = opts.raw || {};
  const autoSubmitted = headerVal(raw, "auto-submitted").toLowerCase();
  const autoResponse =
    headerVal(raw, "x-autoreply") || headerVal(raw, "x-autorespond") ||
    headerVal(raw, "x-auto-response") || headerVal(raw, "x-autoresponder") ||
    headerVal(raw, "x-auto-reply") || raw?.autoReply || raw?.received?.autoReply;
  // Classify the customer's NEW text only — strip HTML then the quoted original, so our
  // own "إلغاء الاشتراك" footer quoted back in their reply can't trigger a false opt-out.
  const newText = stripQuotedReply((opts.body || "").replace(/<[^>]+>/g, " "));
  const text = normalizeAr(`${opts.subject || ""}\n${newText}`.toLowerCase());
  const subject = normalizeAr((opts.subject || "").toLowerCase());

  if ((autoSubmitted && autoSubmitted !== "no") || autoResponse) return "auto_reply";
  // Subject-declared auto replies (2027-01-01 miss: «Automatic reply: …» did
  // not match auto[\s-]?reply, and «تأكيد استلام آلي» matched nothing).
  if (
    /automatic (reply|response|message)|automated (reply|response|message)|auto[\s-]?(reply|response|responder)|out of office|away from (the )?office|vacation (reply|response)/.test(subject) ||
    /(رد|رساله|اجابه) (الي|تلقائي|اوتوماتيكي)|تاكيد استلام|اشعار استلام|خارج (المكتب|الدوام)|في اجازه|علي اجازه/.test(subject)
  ) {
    return "auto_reply";
  }
  if (
    /out of office|auto[\s-]?(reply|response)|automatic (reply|response|message)|automated (reply|response|message)|this is an? (automated|automatic)|do not reply to this (automated|automatic)|vacation|thank you for contacting[^.]*we have received your (email|message)|we have received your (email|message)[^.]*will get back/.test(text) ||
    /علي اجازه|خارج المكتب|خارج اوقات الدوام|رساله تلقائيه|رد تلقائي|رساله اليه|رد الي|تاكيد استلام الي|هذه رساله (اليه|تلقائيه)|لا ترد علي هذه الرساله الاليه|ساعود|استلمنا رسالتكم[^.]*سيتواصل معكم فريقنا|تم استلام (رسالتكم|بريدكم)[^.]*سيتواصل معكم فريقنا/.test(text)
  ) {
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
