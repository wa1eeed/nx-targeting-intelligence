// Growth logic borrowed as concepts from mature marketing platforms (Brevo-class),
// rebuilt for iSales' cold-outreach reality. Pure functions only — every number
// shown anywhere (score, A/B winner, deliverability, forecast) derives from
// these definitions so counters can never drift between surfaces.

// ---------------------------------------------------------------- A/B test
/** Deterministic assignment: same opportunity + step always lands in the same
 *  variant, so re-runs, retries and previews never flip a customer mid-test. */
export function abAssign(key: string, splitPercentB: number): "A" | "B" {
  const split = Math.max(0, Math.min(100, Math.round(splitPercentB)));
  if (split <= 0) return "A";
  if (split >= 100) return "B";
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100 < split ? "B" : "A";
}

export type AbVariantStats = { sent: number; clicked: number; replied: number };
export type AbVerdict = {
  a: AbVariantStats & { clickRate: number; replyRate: number };
  b: AbVariantStats & { clickRate: number; replyRate: number };
  /** "A" | "B" only with enough evidence; otherwise null = keep collecting. */
  winner: "A" | "B" | null;
  note: string;
};

const rate = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);

/** Winner is judged on reply first, then click — opens are too noisy
 *  (privacy proxies) to decide anything. Needs >=30 sent per variant. */
export function abVerdict(a: AbVariantStats, b: AbVariantStats, minPerVariant = 30): AbVerdict {
  const A = { ...a, clickRate: rate(a.clicked, a.sent), replyRate: rate(a.replied, a.sent) };
  const B = { ...b, clickRate: rate(b.clicked, b.sent), replyRate: rate(b.replied, b.sent) };
  if (a.sent < minPerVariant || b.sent < minPerVariant) {
    return { a: A, b: B, winner: null, note: `لسا نجمع دليل — نحتاج ${minPerVariant} رسالة مرسلة على الأقل لكل نسخة قبل الحكم.` };
  }
  const score = (v: typeof A) => v.replyRate * 3 + v.clickRate;
  if (score(A) === score(B)) return { a: A, b: B, winner: null, note: "النسختان متعادلتان في الرد والنقر — خلّ الاختبار يكمل أو غيّر عنصراً أوضح." };
  const winner = score(B) > score(A) ? "B" : "A";
  return { a: A, b: B, winner, note: `النسخة ${winner} متقدمة بالرد والنقر — اعتمدها وابدأ اختبار عنصر جديد.` };
}

// ---------------------------------------------------------- interest score
export type InterestSignals = {
  opens: number;
  clicks: number;
  replies: number;
  interestedReply: boolean;
  lastEventAt?: Date | string | null;
  bounced?: boolean;
  complained?: boolean;
  unsubscribed?: boolean;
};
export type Interest = { score: number; level: "hot" | "warm" | "cold" | "stopped"; reasons: string[] };

/** 0..100. Click and reply dominate; repeated opens help a little; anything
 *  negative stops the score cold. Recency decays after 7/30 days. */
export function interestScore(s: InterestSignals, now = new Date()): Interest {
  if (s.complained || s.unsubscribed) return { score: 0, level: "stopped", reasons: [s.complained ? "اشتكى من الرسالة" : "ألغى الاشتراك"] };
  if (s.bounced) return { score: 0, level: "stopped", reasons: ["ارتدت الرسالة وما وصلت"] };
  const reasons: string[] = [];
  let score = 0;
  if (s.interestedReply) { score += 60; reasons.push("ردّ وأبدى اهتماماً"); }
  else if (s.replies > 0) { score += 35; reasons.push("ردّ على رسالتنا"); }
  if (s.clicks > 0) { score += Math.min(50, 35 + (s.clicks - 1) * 8); reasons.push(s.clicks > 1 ? `نقر الرابط ${s.clicks} مرات` : "نقر رابط التفاصيل"); }
  if (s.opens > 0) { score += Math.min(20, 8 + (s.opens - 1) * 4); reasons.push(s.opens > 1 ? `فتح الرسالة ${s.opens} مرات` : "فتح الرسالة"); }
  if (s.lastEventAt) {
    const days = (now.getTime() - new Date(s.lastEventAt).getTime()) / 86400000;
    if (days > 30) { score = Math.round(score * 0.4); reasons.push("آخر تفاعل قبل أكثر من شهر"); }
    else if (days > 7) { score = Math.round(score * 0.7); reasons.push("آخر تفاعل قبل أكثر من أسبوع"); }
  }
  score = Math.max(0, Math.min(100, score));
  const level = score >= 50 ? "hot" : score >= 25 ? "warm" : "cold";
  return { score, level, reasons };
}
export const INTEREST_LABEL: Record<Interest["level"], string> = {
  hot: "ساخن — تابعه اليوم",
  warm: "مهتم شوي",
  cold: "لسا بارد",
  stopped: "واقف",
};

// ------------------------------------------------------------- deliverability
export type DeliverabilityInput = { sent: number; delivered: number; bounced: number; complained: number; unsubscribed: number };
export type Deliverability = {
  bounceRate: number; complaintRate: number; unsubscribeRate: number;
  level: "good" | "watch" | "danger" | "no_data";
  notes: string[];
};
/** Thresholds follow mailbox-provider practice: bounce >2% watch, >5% danger;
 *  complaint >0.1% watch, >0.3% danger. */
export function deliverabilityHealth(i: DeliverabilityInput): Deliverability {
  if (i.sent <= 0) return { bounceRate: 0, complaintRate: 0, unsubscribeRate: 0, level: "no_data", notes: ["ما فيه إرسال في الفترة هذي — الأرقام تظهر بعد أول إرسال."] };
  const bounceRate = rate(i.bounced, i.sent);
  const complaintRate = Math.round((i.complained / i.sent) * 10000) / 100;
  const unsubscribeRate = rate(i.unsubscribed, i.sent);
  const notes: string[] = [];
  let level: Deliverability["level"] = "good";
  if (bounceRate > 5) { level = "danger"; notes.push(`الارتداد ${bounceRate}% — فوق حد الخطر 5%. نظّف العناوين قبل ما تزيد الإرسال.`); }
  else if (bounceRate > 2) { level = "watch"; notes.push(`الارتداد ${bounceRate}% — فوق 2%. راجِع مصادر العناوين الجديدة.`); }
  if (complaintRate > 0.3) { level = "danger"; notes.push(`الشكاوى ${complaintRate}% — فوق حد الخطر 0.3%. وقّف وغيّر الصيغة أو الاستهداف.`); }
  else if (complaintRate > 0.1 && level === "good") { level = "watch"; notes.push(`الشكاوى ${complaintRate}% — فوق 0.1%. خفف الإيقاع وراجِع الصيغة.`); }
  if (level === "good") notes.push("الأرقام ضمن الحدود الآمنة — كمّل بنفس الإيقاع.");
  return { bounceRate, complaintRate, unsubscribeRate, level, notes };
}

// --------------------------------------------------------------- reply intent
export type ReplyIntent = "price" | "meeting" | "details" | "not_now" | "not_interested" | "has_solution" | "unknown";
export const REPLY_INTENT_LABEL: Record<ReplyIntent, string> = {
  price: "يسأل عن السعر",
  meeting: "يريد مكالمة أو اجتماعاً",
  details: "يطلب التفاصيل",
  not_now: "التوقيت غير مناسب",
  not_interested: "غير مهتم",
  has_solution: "عنده حل حالي",
  unknown: "نية غير واضحة",
};
export function classifyReplyIntent(text: string): ReplyIntent {
  const t = ` ${(text || "").toLowerCase()} `;
  if (/(سعر|كم التكلفة|كم يكلف|الأسعار|price|cost|how much)/.test(t)) return "price";
  if (/(مكالمة|اجتماع|اتصال|كلمني|موعد|call|meeting|schedule)/.test(t)) return "meeting";
  if (/(غير مهتم|لا شكرا|لا شكراً|ما نحتاج|not interested|no thanks)/.test(t)) return "not_interested";
  if (/(عندنا نظام|عندنا موقع|لدينا نظام|already have|we have)/.test(t)) return "has_solution";
  if (/(لاحقا|لاحقاً|بعدين|الشهر الجاي|السنة الجاية|later|next quarter|next month)/.test(t)) return "not_now";
  if (/(تفاصيل|ارسل|أرسل|معلومات|عرض|details|send|proposal|brochure)/.test(t)) return "details";
  return "unknown";
}

/** Saved replies in the owner's Saudi register. Price line matches the live
 *  Business Hub offer; the owner edits before sending — nothing auto-sends. */
export const SAVED_REPLIES: { id: string; label: string; intent?: ReplyIntent; text: string }[] = [
  { id: "price", label: "السعر", intent: "price", text: "حياكم الله، السعر 4,900 ريال قبل الضريبة بدل 9,800، والعرض إلى 12 يناير. يشمل الموقع كامل مع لوحة التحكم والتشغيل الآلي، وما فيه رسوم تشغيل شهرية عندنا. إذا حبيتوا أشرح لكم وش يشمل بالضبط في مكالمة قصيرة." },
  { id: "details", label: "إرسال التفاصيل", intent: "details", text: "حياكم الله، أرسل لكم التفاصيل كاملة هنا، وإذا حبيتوا نمر عليها سوا في مكالمة قصيرة ونوريكم اللوحة على نشاطكم أنتم، يشرّفنا." },
  { id: "meeting", label: "طلب مكالمة", intent: "meeting", text: "يسعدنا، وش الوقت المناسب لكم؟ مكالمة قصيرة 15 دقيقة نعرض فيها النظام على نشاطكم ونجاوب على أسئلتكم." },
  { id: "has_solution", label: "عندهم حل حالي", intent: "has_solution", text: "تمام، الله يوفقكم. الفرق عندنا إن الموقع يشتغل ويسوّق لحاله من لوحة وحدة، بدون ما تحتاجون فريق يديره كل يوم. إذا حبيتوا مقارنة سريعة في مكالمة قصيرة، حاضرين." },
  { id: "not_now", label: "التوقيت غير مناسب", intent: "not_now", text: "ولا يهمكم، ناخذ راحتكم. نتواصل معكم في الوقت اللي يناسبكم، وإذا احتجتوا أي شي قبلها إحنا حاضرين." },
  { id: "not_interested", label: "غير مهتم — إغلاق لطيف", intent: "not_interested", text: "شاكرين وقتكم وردكم، ونعتذر عن الإزعاج. ما بنراسلكم بعدها، وإذا احتجتونا مستقبلاً يشرّفنا خدمتكم." },
];

// ------------------------------------------------------------------ forecast
export const STAGE_PROBABILITY: Record<string, number> = {
  New: 0.05, Qualified: 0.1, Contacted: 0.15, Replied: 0.3, Meeting: 0.5, Quote: 0.7, Won: 1, Lost: 0, OnHold: 0.05,
};
export function weightedForecast(items: { status: string; valueSar: number }[]): { pipelineSar: number; weightedSar: number; openCount: number } {
  let pipelineSar = 0, weightedSar = 0, openCount = 0;
  for (const i of items) {
    if (i.status === "Won" || i.status === "Lost") continue;
    openCount++;
    pipelineSar += i.valueSar || 0;
    weightedSar += (i.valueSar || 0) * (STAGE_PROBABILITY[i.status] ?? 0.05);
  }
  return { pipelineSar: Math.round(pipelineSar), weightedSar: Math.round(weightedSar), openCount };
}

// ------------------------------------------------------------ Saudi triggers
export type SaudiTriggerInput = {
  commercialRegExpiresAt?: Date | string | null;
  licenseExpiresAt?: Date | string | null;
  tenderMatches?: number;
  newBranchAt?: Date | string | null;
};
export type SaudiTrigger = { kind: "cr_expiry" | "license_expiry" | "tender_match" | "new_branch"; label: string; daysLeft?: number };
/** Pure evaluation; data feeds (registry/tender sources) plug in through the
 *  integration point in services/saudi-triggers.ts. */
export function evaluateSaudiTriggers(i: SaudiTriggerInput, now = new Date(), withinDays = 60): SaudiTrigger[] {
  const out: SaudiTrigger[] = [];
  const days = (d?: Date | string | null) => (d ? Math.ceil((new Date(d).getTime() - now.getTime()) / 86400000) : null);
  const cr = days(i.commercialRegExpiresAt);
  if (cr != null && cr >= 0 && cr <= withinDays) out.push({ kind: "cr_expiry", label: `السجل التجاري ينتهي بعد ${cr} يوم`, daysLeft: cr });
  const lic = days(i.licenseExpiresAt);
  if (lic != null && lic >= 0 && lic <= withinDays) out.push({ kind: "license_expiry", label: `رخصة النشاط تنتهي بعد ${lic} يوم`, daysLeft: lic });
  if ((i.tenderMatches ?? 0) > 0) out.push({ kind: "tender_match", label: `${i.tenderMatches} مناقصة جديدة مطابقة لنشاطهم` });
  const branch = days(i.newBranchAt);
  if (branch != null && branch <= 0 && branch >= -30) out.push({ kind: "new_branch", label: "فرع جديد افتتح قريباً" });
  return out;
}

// ------------------------------------------------------------ journey templates
export const JOURNEY_TEMPLATES = [
  {
    id: "contractors-standard", name: "مقاولون — المسار الأساسي", sector: "مقاولات",
    description: "نقر = متابعة سريعة، فتح بلا نقر = تذكير، صمت = رسالة أخيرة. نفس منطق حملة المقاولين الحية.",
    steps: [
      { id: "tpl-click", name: "متابعة من نقر", trigger: { on: "clicked" }, delayMinutes: 1440, action: "queue", channel: "email", subject: "شفتوا التفاصيل — باقي خطوة", body: "" },
      { id: "tpl-call", name: "مهمة اتصال بالساخن", trigger: { on: "clicked" }, delayMinutes: 60, action: "queue", channel: "call", subject: "", body: "اتصل واسأل وش لفت نظرهم في الصفحة، واعرض مكالمة عرض قصيرة." },
      { id: "tpl-open", name: "تذكير من فتح", trigger: { on: "opened" }, delayMinutes: 4320, action: "queue", channel: "email", subject: "تذكير سريع", body: "" },
      { id: "tpl-close", name: "رسالة أخيرة", trigger: { on: "no_reply", afterDays: 7 }, delayMinutes: 0, action: "queue", channel: "email", subject: "آخر رسالة منا", body: "" },
    ],
  },
  {
    id: "clinics-multichannel", name: "عيادات — متعدد القنوات", sector: "عيادات",
    description: "بريد ثم واتساب لمن تفاعل ثم مهمة اتصال، والإيقاف عند أول رد من أي جهة في الشركة.",
    steps: [
      { id: "tpl-wa", name: "واتساب بعد النقر", trigger: { on: "clicked" }, delayMinutes: 240, action: "queue", channel: "whatsapp", subject: "", body: "" },
      { id: "tpl-li", name: "تواصل LinkedIn", trigger: { on: "no_open", afterDays: 4 }, delayMinutes: 0, action: "queue", channel: "linkedin", subject: "", body: "تواصل مع صانع القرار واذكر فرعهم الجديد أو توسعهم، بدون بيع مباشر." },
      { id: "tpl-close2", name: "رسالة أخيرة", trigger: { on: "no_reply", afterDays: 10 }, delayMinutes: 0, action: "queue", channel: "email", subject: "آخر رسالة منا", body: "" },
    ],
  },
] as const;

// ------------------------------------------------------- integration helpers
import { createHmac, timingSafeEqual } from "crypto";
export function verifyWebhookSignature(secret: string, body: string, signature: string | null): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  const given = signature.replace(/^sha256=/, "").trim();
  if (given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
export function callLink(phone?: string | null): string | null {
  const digits = (phone || "").replace(/[^\d+]/g, "");
  return digits.length >= 9 ? `tel:${digits}` : null;
}
export function whatsappLink(phone?: string | null, text?: string): string | null {
  let digits = (phone || "").replace(/\D/g, "");
  if (digits.startsWith("05")) digits = "966" + digits.slice(1);
  if (digits.length < 11) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
