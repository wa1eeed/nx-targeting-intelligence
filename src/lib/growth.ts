import { abMinPerVariant, pipelineCoverage } from "./campaign-metrics";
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
  /** Leading variant once the minimum sample is met (reply weighted over click).
   *  Null while the sample is insufficient — no early winner, ever. */
  winner: "A" | "B" | null;
  /** Minimum sent per variant for a detectable effect on the judged metric. */
  minPerVariant: number;
  sampleSufficient: boolean;
  /** Variant safe to apply: only when the two-proportion z-test is significant. */
  suggestedWinner: "A" | "B" | null;
  /** Metric the significance test judged: reply if any replies, else click. */
  metric: "reply" | "click";
  zScore: number;
  /** Two-sided p-value of the z-test (0..1). */
  pValue: number;
  /** 1 - pValue, as a percent with one decimal. */
  confidencePercent: number;
  significant: boolean;
  note: string;
};

/** Standard-normal CDF (Abramowitz–Stegun 7.1.26 erf approximation). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const upper = poly * Math.exp(-(z * z) / 2) / Math.sqrt(2 * Math.PI);
  return z >= 0 ? 1 - upper : upper;
}

/** Two-proportion z-test. Returns z (B minus A), two-sided p, significance at 95%. */
export function twoProportionZTest(
  a: { successes: number; total: number },
  b: { successes: number; total: number },
): { zScore: number; pValue: number; significant: boolean } {
  if (a.total <= 0 || b.total <= 0) return { zScore: 0, pValue: 1, significant: false };
  const pa = a.successes / a.total;
  const pb = b.successes / b.total;
  const pooled = (a.successes + b.successes) / (a.total + b.total);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / a.total + 1 / b.total));
  if (se === 0) return { zScore: 0, pValue: 1, significant: false };
  const z = (pb - pa) / se;
  const pValue = Math.min(1, Math.max(0, 2 * (1 - normalCdf(Math.abs(z)))));
  return { zScore: Math.round(z * 1000) / 1000, pValue: Math.round(pValue * 10000) / 10000, significant: pValue < 0.05 };
}

const rate = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);

/** Winner is judged on reply first, then click — opens are too noisy
 *  (privacy proxies) to decide anything. The old minimum was 30/variant:
 *  on a no-open step judged by clicks that declares winners on noise
 *  (owner analysis 2027-01-01). The minimum is now computed for a
 *  detectable effect (abMinPerVariant: floor 200/variant, ~750 for click
 *  and ~2300 for reply at the live baselines — a doubling effect) and NO winner — not even a "leader" — is named until
 *  both variants reach it AND the two-proportion test is significant
 *  for suggestedWinner. For a no-open step, judge reply (or open, with
 *  the measurement-health caveat), not click: the step exists because
 *  they did not open, so click is the rarest, noisiest signal there. */
export function abVerdict(a: AbVariantStats, b: AbVariantStats, minPerVariant?: number): AbVerdict {
  const A = { ...a, clickRate: rate(a.clicked, a.sent), replyRate: rate(a.replied, a.sent) };
  const B = { ...b, clickRate: rate(b.clicked, b.sent), replyRate: rate(b.replied, b.sent) };
  const metric: "reply" | "click" = a.replied + b.replied > 0 ? "reply" : "click";
  const baseline = (a.sent + b.sent) > 0
    ? ((metric === "reply" ? a.replied + b.replied : a.clicked + b.clicked) / (a.sent + b.sent))
    : undefined;
  const min = minPerVariant ?? abMinPerVariant(metric, baseline);
  const z = twoProportionZTest(
    { successes: metric === "reply" ? a.replied : a.clicked, total: a.sent },
    { successes: metric === "reply" ? b.replied : b.clicked, total: b.sent },
  );
  const sampleSufficient = a.sent >= min && b.sent >= min;
  const stats = {
    metric, zScore: z.zScore, pValue: z.pValue,
    significant: sampleSufficient && z.significant,
    confidencePercent: Math.round((1 - z.pValue) * 1000) / 10,
    minPerVariant: min, sampleSufficient,
  };
  if (!sampleSufficient) {
    return { a: A, b: B, winner: null, suggestedWinner: null, ...stats,
      note: `العينة غير كافية للحكم — نحتاج ${min} رسالة طلعت على الأقل لكل نسخة عشان يبين فرق حقيقي في ${metric === "reply" ? "الرد" : "النقر"} (الحين A: ${a.sent}، B: ${b.sent}). أي تقدم ظاهر قبلها ضجيج، ولا فائز يعلن. لخطوة «ما انفتحت» احكم بالرد لا بالنقر.` };
  }
  const score = (v: typeof A) => v.replyRate * 3 + v.clickRate;
  if (score(A) === score(B)) return { a: A, b: B, winner: null, suggestedWinner: null, ...stats, note: "النسختان متعادلتان في الرد والنقر — خلّ الاختبار يكمل أو غيّر عنصراً أوضح." };
  const winner = score(B) > score(A) ? "B" : "A";
  if (!z.significant) {
    return { a: A, b: B, winner, suggestedWinner: null, ...stats,
      note: `النسخة ${winner} متقدمة ظاهرياً لكن الفرق غير مؤكد إحصائياً (ثقة ${stats.confidencePercent}%، نحتاج 95%) — كمّل جمع الرسائل قبل اعتماد فائز.` };
  }
  return { a: A, b: B, winner, suggestedWinner: winner, ...stats,
    note: `النسخة ${winner} فائزة بثقة ${stats.confidencePercent}% في ${metric === "reply" ? "الرد" : "النقر"} — اعتمدها وابدأ اختبار عنصر جديد.` };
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
export type InterestFactor = { key: string; label: string; points: number };
export type Interest = { score: number; level: "hot" | "warm" | "cold" | "stopped"; reasons: string[]; factors: InterestFactor[] };

/** 0..100. Click and reply dominate; repeated opens help a little; anything
 *  negative stops the score cold. Recency decays after 7/30 days.
 *  `factors` explains every point in Arabic so any surface can show why. */
export function interestScore(s: InterestSignals, now = new Date()): Interest {
  if (s.complained || s.unsubscribed) {
    const label = s.complained ? "اشتكى من الرسالة" : "ألغى الاشتراك";
    return { score: 0, level: "stopped", reasons: [label], factors: [{ key: "stopped", label, points: 0 }] };
  }
  if (s.bounced) return { score: 0, level: "stopped", reasons: ["ارتدت الرسالة وما وصلت"], factors: [{ key: "bounced", label: "ارتدت الرسالة وما وصلت", points: 0 }] };
  const factors: InterestFactor[] = [];
  if (s.interestedReply) factors.push({ key: "interested_reply", label: "ردّ وأبدى اهتماماً", points: 60 });
  else if (s.replies > 0) factors.push({ key: "reply", label: "ردّ على رسالتنا", points: 35 });
  if (s.clicks > 0) factors.push({ key: "clicks", label: s.clicks > 1 ? `نقر الرابط ${s.clicks} مرات` : "نقر رابط التفاصيل", points: Math.min(50, 35 + (s.clicks - 1) * 8) });
  if (s.opens > 0) factors.push({ key: "opens", label: s.opens > 1 ? `فتح الرسالة ${s.opens} مرات` : "فتح الرسالة", points: Math.min(20, 8 + (s.opens - 1) * 4) });
  let score = factors.reduce((sum, f) => sum + f.points, 0);
  if (s.lastEventAt && score > 0) {
    const days = (now.getTime() - new Date(s.lastEventAt).getTime()) / 86400000;
    if (days > 30) { const cut = score - Math.round(score * 0.4); score -= cut; factors.push({ key: "decay_30", label: "آخر تفاعل قبل أكثر من شهر", points: -cut }); }
    else if (days > 7) { const cut = score - Math.round(score * 0.7); score -= cut; factors.push({ key: "decay_7", label: "آخر تفاعل قبل أكثر من أسبوع", points: -cut }); }
  }
  score = Math.max(0, Math.min(100, score));
  const level = score >= 50 ? "hot" : score >= 25 ? "warm" : "cold";
  return { score, level, reasons: factors.map((f) => f.label), factors };
}
export const INTEREST_LABEL: Record<Interest["level"], string> = {
  hot: "ساخن — تابعه اليوم",
  warm: "مهتم شوي",
  cold: "لسا بارد",
  stopped: "واقف",
};

// ------------------------------------------------------------- deliverability
export type DeliverabilityInput = {
  sent: number; delivered: number; bounced: number; complained: number;
  /** Only people who actually unsubscribed — never every suppressed address. */
  unsubscribed: number;
  /** Every address added to the do-not-contact list in the period. */
  suppressedTotal?: number;
};

/** Classify a suppression reason. Bounced/complained/manual addresses are
 *  suppressed, but they did NOT unsubscribe; counting them as unsubscribes
 *  was the live 2026-12-30 counter error (41 suppressions, 1 unsubscribe). */
export function suppressionKind(reason: string | null | undefined): "unsubscribed" | "bounced" | "complained" | "manual" | "other" {
  const r = String(reason ?? "").trim().toLowerCase();
  if (r === "unsubscribe" || /إلغاء اشتراك|unsubscribed/.test(r)) return "unsubscribed";
  if (r === "email.bounced" || r === "ارتداد" || /bounced/.test(r)) return "bounced";
  if (r === "email.complained" || r === "شكوى" || /complained/.test(r)) return "complained";
  if (!r || r === "manual" || r === "يدوي") return "manual";
  return "other";
}

export const SUPPRESSION_REASON_AR: Record<ReturnType<typeof suppressionKind>, string> = {
  unsubscribed: "ألغى اشتراكه",
  bounced: "ارتدت رسالته",
  complained: "اشتكى كرسائل مزعجة",
  manual: "منع يدوي",
  other: "سبب آخر",
};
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
  // Polite deferral first (2027-01-01, الإنماء الأولى): «حفظ بياناتكم…
  // سنتواصل عند الحاجة» is not-now, never a meeting request — even when
  // the quoted thread around it mentions a call.
  if (/(حفظ بياناتكم|حفظنا بياناتكم|سنتواصل معكم عند الحاجة|نتواصل عند الحاجة|عند الحاجة لخدماتكم|تم استلام عرضكم|سنعود إليكم|we will contact you|keep your details|on file)/.test(t)) return "not_now";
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
export const STAGE_LABEL_AR: Record<string, string> = {
  New: "جديدة", Qualified: "مؤهلة", Contacted: "تم التواصل", Replied: "ردّت", Meeting: "اجتماع",
  Quote: "عرض سعر", Won: "مكسوبة", Lost: "خاسرة", OnHold: "معلّقة",
};
export type ForecastExplanation = {
  pipelineSar: number; weightedSar: number; openCount: number;
  valuedCount: number; coveragePercent: number; showWeighted: boolean;
  pipelineLabel: string;
  byStage: { status: string; label: string; count: number; valueSar: number; probabilityPercent: number; weightedSar: number }[];
  note: string;
};
/** Weighted forecast with a per-stage explanation of every riyal. */
export function explainForecast(items: { status: string; valueSar: number }[]): ForecastExplanation {
  const map = new Map<string, ForecastExplanation["byStage"][number]>();
  for (const i of items) {
    if (i.status === "Won" || i.status === "Lost") continue;
    const prob = STAGE_PROBABILITY[i.status] ?? 0.05;
    const row = map.get(i.status) ?? { status: i.status, label: STAGE_LABEL_AR[i.status] ?? i.status, count: 0, valueSar: 0, probabilityPercent: Math.round(prob * 100), weightedSar: 0 };
    row.count++; row.valueSar += i.valueSar || 0; row.weightedSar += (i.valueSar || 0) * prob;
    map.set(i.status, row);
  }
  const byStage = [...map.values()].map((r) => ({ ...r, valueSar: Math.round(r.valueSar), weightedSar: Math.round(r.weightedSar) }))
    .sort((x, y) => y.weightedSar - x.weightedSar);
  const pipelineSar = byStage.reduce((s, r) => s + r.valueSar, 0);
  const weightedSar = byStage.reduce((s, r) => s + r.weightedSar, 0);
  const openCount = byStage.reduce((s, r) => s + r.count, 0);
  // Honest coverage (2027-01-01): most estimates are empty, so the sum is
  // a partial tally, never a forecast. Weighted hides below 50% coverage.
  const cov = pipelineCoverage(items.map((i) => ({ status: i.status, estimatedValue: i.valueSar })));
  return { pipelineSar, weightedSar, openCount, byStage,
    valuedCount: cov.valuedCount, coveragePercent: cov.coveragePercent,
    showWeighted: cov.showWeighted, pipelineLabel: cov.label,
    note: openCount
      ? `${cov.label}: ${pipelineSar.toLocaleString("en-US")} ريال من ${cov.valuedCount} فرصة مدخلة القيمة من ${openCount} مفتوحة (${cov.coveragePercent}%). ` +
        (cov.showWeighted
          ? `المرجح باحتمال المرحلة ${weightedSar.toLocaleString("en-US")} ريال للترتيب بس، مو توقع دخل.`
          : "المرجح مخفي لأن تغطية القيم أقل من 50% — عرضه يوهم إنه توقع.")
      : "ما فيه فرص مفتوحة — القيمة تظهر بعد إضافة فرص وقيم تقديرية." };
}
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
    description: "بريد ثم واتساب لمن تفاعل ثم مهمة اتصال، والإيقاف عند أول رد من العميل المحتمل أو أي جهة عنده.",
    steps: [
      { id: "tpl-wa", name: "واتساب بعد النقر", trigger: { on: "clicked" }, delayMinutes: 240, action: "queue", channel: "whatsapp", subject: "", body: "" },
      { id: "tpl-li", name: "تواصل LinkedIn", trigger: { on: "no_open", afterDays: 4 }, delayMinutes: 0, action: "queue", channel: "linkedin", subject: "", body: "تواصل مع صانع القرار واذكر فرعهم الجديد أو توسعهم، بدون بيع مباشر." },
      { id: "tpl-close2", name: "رسالة أخيرة", trigger: { on: "no_reply", afterDays: 10 }, delayMinutes: 0, action: "queue", channel: "email", subject: "آخر رسالة منا", body: "" },
    ],
  },
] as const;

// ------------------------------------------------------- integration helpers
import { createHmac, timingSafeEqual } from "crypto";
export { abMinPerVariant };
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

// ------------------------------------------------- hot-company contact route
/** A hot company with no reachable number must NOT escalate as a call
 *  alert (2026-12-29): resolve phone/WhatsApp from the company record AND
 *  its contacts (verified first), and say exactly what is missing. */
export type HotContact = {
  phone: string;
  whatsapp: string;
  whatsappLink: string | null;
  callLink: string | null;
  /** Where the number came from: company | contact:<name> | whatsapp_link | none */
  source: string;
  missing: Array<"phone" | "whatsapp">;
  /** True when neither phone nor WhatsApp exists: a number-search task
   *  must precede any call task/alert. */
  needsNumberSearch: boolean;
  nextStepAr: string;
};

type HotCompanyLike = {
  phone?: string | null; mobile?: string | null;
  whatsapp?: string | null; whatsappLink?: string | null;
  contactPhones?: unknown;
};
type HotContactLike = {
  name?: string | null; phone?: string | null; mobile?: string | null;
  whatsapp?: string | null; verifiedAt?: Date | string | null;
  phoneEligibility?: string | null; whatsappEligibility?: string | null;
};

const usableNumber = (v: unknown): string => {
  const s = String(v ?? "").trim();
  return s.replace(/\D/g, "").length >= 9 ? s : "";
};

export function resolveHotContact(company: HotCompanyLike | null | undefined, contacts: HotContactLike[] = []): HotContact {
  const c = company ?? {};
  // Verified contacts first, then the rest; ineligible channels skipped.
  const sorted = [...contacts].sort((a, b) =>
    Number(!!b.verifiedAt) - Number(!!a.verifiedAt));
  const contactPhone = sorted
    .filter((x) => x.phoneEligibility !== "Ineligible" && x.phoneEligibility !== "Unsubscribed")
    .map((x) => ({ value: usableNumber(x.mobile) || usableNumber(x.phone), name: x.name ?? "" }))
    .find((x) => x.value);
  const contactWhatsapp = sorted
    .filter((x) => x.whatsappEligibility !== "Ineligible" && x.whatsappEligibility !== "Unsubscribed")
    .map((x) => ({ value: usableNumber(x.whatsapp) || usableNumber(x.mobile), name: x.name ?? "" }))
    .find((x) => x.value);
  const extraPhones = Array.isArray(c.contactPhones)
    ? (c.contactPhones as any[]).map((x) => usableNumber(typeof x === "string" ? x : x?.value)).filter(Boolean)
    : [];
  const waLinkNumber = (() => {
    const m = /wa\.me\/(\d{9,15})/.exec(String(c.whatsappLink ?? ""));
    return m ? m[1] : "";
  })();

  const phone = usableNumber(c.mobile) || usableNumber(c.phone) || contactPhone?.value || extraPhones[0] || "";
  const whatsapp = usableNumber(c.whatsapp) || usableNumber(c.mobile) || contactWhatsapp?.value || waLinkNumber || "";
  const source = usableNumber(c.mobile) || usableNumber(c.phone) || usableNumber(c.whatsapp)
    ? "company"
    : contactPhone?.value || contactWhatsapp?.value
      ? `contact:${contactPhone?.name || contactWhatsapp?.name || ""}`
      : waLinkNumber
        ? "whatsapp_link"
        : extraPhones[0]
          ? "company_contact_phones"
          : "none";
  const missing: Array<"phone" | "whatsapp"> = [];
  if (!phone) missing.push("phone");
  if (!whatsapp) missing.push("whatsapp");
  const needsNumberSearch = !phone && !whatsapp;
  return {
    phone, whatsapp,
    whatsappLink: whatsappLink(whatsapp || phone),
    callLink: callLink(phone || whatsapp),
    source, missing, needsNumberSearch,
    nextStepAr: needsNumberSearch
      ? "ما عندنا رقم هاتف ولا واتساب موثق لهالعميل المحتمل — أول خطوة: ابحث عن رقمه من مصدر رسمي وحدّث بياناته، وبعدها مهمة الاتصال."
      : missing.length
        ? `عندنا ${phone ? "هاتف" : "واتساب"} بس — تواصل عليه اليوم، وكمّل الناقص (${missing.includes("phone") ? "الهاتف" : "الواتساب"}) من مصدر موثق.`
        : "اتصل أو راسل واتساب اليوم واعرض مكالمة عرض قصيرة.",
  };
}
