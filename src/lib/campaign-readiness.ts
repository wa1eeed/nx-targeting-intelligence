// Wave 6 campaign readiness + form validation (pure, tested).
// A campaign may always be saved as a draft; activating requires the
// minimum Claude needs to run it. The same checklist drives the live
// missing-items list in the form and the server-side activation gate.

/** One qualification default everywhere (form, run-path, action fallback). */
export const DEFAULT_MIN_QUALIFICATION = 50;

export type ReadinessItem = { key: string; label: string; done: boolean; required: boolean };

export function campaignReadiness(c: {
  name?: string | null;
  objective?: string | null;
  product?: string | null;
  targetDescription?: string | null;
  geoMarket?: string | null;
  targetingCriteria?: string | null;
  exclusionCriteria?: string | null;
  mode?: string | null;
  extraInstructions?: string | null;
}): ReadinessItem[] {
  const has = (v?: string | null) => !!(v ?? "").trim();
  const brief = `${c.objective ?? ""} ${c.extraInstructions ?? ""}`;
  return [
    { key: "name", label: "اسم الحملة", done: has(c.name), required: true },
    { key: "product", label: "المنتج أو الخدمة المراد تسويقها", done: has(c.product), required: true },
    { key: "target", label: "وصف العملاء المحتملين المستهدفين", done: has(c.targetDescription), required: true },
    { key: "criteria", label: "معايير الاستهداف", done: has(c.targetingCriteria), required: true },
    { key: "objective", label: "الهدف التجاري", done: has(c.objective), required: false },
    { key: "geo", label: "السوق الجغرافي", done: has(c.geoMarket), required: false },
    { key: "exclusion", label: "معايير الاستبعاد", done: has(c.exclusionCriteria), required: false },
    // Launch checklist (2027-01-01 critique): warn-level in the form,
    // block-level facts (generic %, bounce, measurement) via
    // campaignLaunchGates where the numbers are measured.
    { key: "proof", label: "عنصر إثبات محدد، أو تصريح صريح إنه ما فيه إثبات بعد (في الهدف أو نهج الصياغة)", done: /إثبات|نتيجة موثقة|عميل سابق|ما فيه إثبات|بدون إثبات/.test(brief), required: false },
    { key: "kill_criteria", label: "معايير إيقاف مكتوبة: بعد كم واصلة وبأي رد إيجابي/اجتماعات توقف أو تغير", done: /معيار إيقاف|نوقف إذا|يوقف إذا|kill criteria/i.test(brief), required: false },
    { key: "named_decision_maker", label: "أولوية صاحب قرار مسمى، والبريد العام آخر خيار", done: /صاحب قرار|بريد عام|info@/.test(`${brief} ${c.targetingCriteria ?? ""}`), required: false },
    { key: "measurement_check", label: "فحص صحة قياس الفتح قبل التوسع (50 واصلة بلا فتح = قياس مشكوك)", done: /قياس الفتح|صحة القياس/.test(brief), required: false },
  ];
}

export function missingRequired(c: Parameters<typeof campaignReadiness>[0]): ReadinessItem[] {
  return campaignReadiness(c).filter((i) => i.required && !i.done);
}
export function canActivate(c: Parameters<typeof campaignReadiness>[0]): boolean {
  return missingRequired(c).length === 0;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function validateCampaignNumbers(input: {
  minQualification?: number;
  companiesPerRun?: number;
  windowStart?: string;
  windowEnd?: string;
  campaignDailyLimit?: number;
  campaignHourlyLimit?: number;
  spacingMinutes?: number;
  cooldownHours?: number;
  bulkBatchSize?: number;
}): string[] {
  const errors: string[] = [];
  const inRange = (v: number | undefined, lo: number, hi: number, label: string) => {
    if (v !== undefined && (!Number.isFinite(v) || v < lo || v > hi)) errors.push(`${label} يجب أن يكون بين ${lo} و${hi}.`);
  };
  inRange(input.minQualification, 0, 100, "الحد الأدنى للتأهيل");
  inRange(input.companiesPerRun, 1, 100, "عدد العملاء المحتملين في الجولة");
  inRange(input.campaignDailyLimit, 0, 500, "الحد اليومي للحملة");
  inRange(input.campaignHourlyLimit, 0, 100, "الحد الساعي للحملة");
  inRange(input.spacingMinutes, 0, 120, "التباعد الآلي (دقائق)");
  inRange(input.cooldownHours, 0, 720, "التهدئة (ساعات)");
  inRange(input.bulkBatchSize, 1, 100, "حجم الدفعة الجماعية");
  if (input.windowStart && !HHMM.test(input.windowStart)) errors.push("نبدأ الإرسال من بصيغة HH:MM.");
  if (input.windowEnd && !HHMM.test(input.windowEnd)) errors.push("نوقف الإرسال عند بصيغة HH:MM.");
  if (input.windowStart && input.windowEnd && HHMM.test(input.windowStart) && HHMM.test(input.windowEnd) && input.windowEnd <= input.windowStart) {
    errors.push("نوقف الإرسال عند يجب أن تكون بعد بدايتها.");
  }
  return errors;
}

// ── Launch gates (owner analysis 2027-01-01) ────────────────────────────────
// The contractors campaign launched into 93% generic inboxes with no
// proof element, no kill criteria and broken open measurement, then ran
// to 657 sends before anyone could call it. These gates are checked
// BEFORE scale: block = do not activate/scale, warn = owner may proceed
// knowingly. Pure: the caller supplies the facts it measured.
export type LaunchGateLevel = "ok" | "warn" | "block";
export type LaunchGate = { key: string; label: string; level: LaunchGateLevel; detail: string };
export type LaunchFacts = {
  /** % of queued/targeted recipients on generic inboxes (info@ …). */
  genericEmailPercent?: number | null;
  /** Distinct companies in the segment ready to contact. */
  segmentSize?: number | null;
  /** One offer, one pain — stated in the campaign instructions. */
  oneOfferOnePain?: boolean | null;
  /** Proof element present, or explicitly declared none. */
  proof?: "present" | "explicit_none" | "missing" | null;
  /** Exactly one low-friction CTA in the first message. */
  singleLowFrictionCta?: boolean | null;
  suppressionChecked?: boolean | null;
  /** Expected bounce % from sending history. */
  expectedBouncePercent?: number | null;
  /** Open-measurement health checked before scale. */
  measurementHealthy?: boolean | null;
  /** Kill criteria written before launch (reply/meeting thresholds + sample). */
  killCriteria?: string | null;
  /** Named decision-maker is the preferred recipient. */
  namedDecisionMakerPreferred?: boolean | null;
};

export function campaignLaunchGates(f: LaunchFacts): LaunchGate[] {
  const gates: LaunchGate[] = [];
  const add = (key: string, label: string, level: LaunchGateLevel, detail: string) =>
    gates.push({ key, label, level, detail });

  if (f.genericEmailPercent == null) {
    add("generic_email", "نسبة البريد العام", "warn", "ما انقاست بعد — قسها من الطابور قبل التفعيل. البريد العام ما يوصل صاحب قرار غالباً.");
  } else if (f.genericEmailPercent > 80) {
    add("generic_email", "نسبة البريد العام", "block", `${f.genericEmailPercent}% بريد عام (info@ ونحوه) — هذا استهداف صندوق مشترك مو صاحب قرار. لا توسع قبل ما تلقى بريد شخص أو قسم محدد لأغلب القائمة.`);
  } else if (f.genericEmailPercent > 50) {
    add("generic_email", "نسبة البريد العام", "warn", `${f.genericEmailPercent}% بريد عام — فوق النص. النتائج بتنقرأ كمشكلة استهداف قبل ما تكون مشكلة صياغة.`);
  } else {
    add("generic_email", "نسبة البريد العام", "ok", `${f.genericEmailPercent}% بريد عام — ضمن حد مقبول.`);
  }

  add("named_decision_maker", "صاحب قرار مسمى مفضل",
    f.namedDecisionMakerPreferred ? "ok" : "warn",
    f.namedDecisionMakerPreferred
      ? "الأولوية لبريد صاحب قرار أو قسم محدد، والعام آخر خيار."
      : "حدد إن الأولوية لصاحب قرار مسمى أو قسم محدد، والبريد العام آخر خيار لا الافتراضي.");

  if (f.segmentSize == null) {
    add("segment_size", "حجم الشريحة", "warn", "ما انحسب حجم الشريحة الجاهزة — شريحة أصغر من 50 ما تعطي حكم، وأكبر من قدرة المتابعة تحرق السوق.");
  } else if (f.segmentSize < 50) {
    add("segment_size", "حجم الشريحة", "warn", `${f.segmentSize} عميل محتمل بس — العينة أصغر من أن تحكم على الصياغة. وسع الشريحة أو عاملها كتجربة استكشاف لا حكم.`);
  } else {
    add("segment_size", "حجم الشريحة", "ok", `${f.segmentSize} عميل محتمل جاهز — حجم يكفي لقراءة أولية.`);
  }

  add("one_offer_one_pain", "عرض واحد وألم واحد",
    f.oneOfferOnePain ? "ok" : "warn",
    f.oneOfferOnePain ? "الرسالة الأولى عرض واحد لألم واحد." : "ثبت عرضاً واحداً وألماً واحداً للرسالة الأولى — سرد المميزات يقتل الرد.");

  if (f.proof === "present") add("proof", "عنصر إثبات", "ok", "فيه إثبات محدد (نتيجة/عميل/رقم موثق) في الرسالة أو صفحة التفاصيل.");
  else if (f.proof === "explicit_none") add("proof", "عنصر إثبات", "warn", "معلن صراحة: ما فيه إثبات بعد. مقبول كقرار واعٍ، وتوقع رد أضعف لين يتوفر إثبات.");
  else add("proof", "عنصر إثبات", "warn", "ما فيه عنصر إثبات ولا إعلان صريح بغيابه — ادعاء بلا دليل أضعف رسالة. أضف إثباتاً أو صرح إنه ما فيه.");

  add("single_cta", "دعوة وحدة خفيفة",
    f.singleLowFrictionCta ? "ok" : "warn",
    f.singleLowFrictionCta ? "دعوة وحدة يجاوب عليها بكلمة أو جملة." : "خل الدعوة وحدة وخفيفة: سؤال يجاوب بكلمة، مو زر تفاصيل + مكالمة + رد مع بعض.");

  add("suppression", "فحص قائمة المنع وجودة البيانات",
    f.suppressionChecked ? "ok" : "block",
    f.suppressionChecked ? "قائمة المنع والعناوين مفحوصة قبل الإرسال." : "افحص قائمة المنع وجودة العناوين قبل أي إرسال — إرسال لممنوع أو مرتد سابقاً يضر النطاق.");

  if (f.expectedBouncePercent == null) {
    add("expected_bounce", "الارتداد المتوقع", "warn", "ما انحسب من تاريخ الإرسال — احسبه قبل ما توسع.");
  } else if (f.expectedBouncePercent > 5) {
    add("expected_bounce", "الارتداد المتوقع", "block", `الارتداد المتوقع ${f.expectedBouncePercent}% فوق حد الخطر 5% — نظف العناوين قبل الإرسال.`);
  } else if (f.expectedBouncePercent > 2) {
    add("expected_bounce", "الارتداد المتوقع", "warn", `الارتداد المتوقع ${f.expectedBouncePercent}% فوق 2% — راجع مصادر العناوين.`);
  } else {
    add("expected_bounce", "الارتداد المتوقع", "ok", `الارتداد المتوقع ${f.expectedBouncePercent}% ضمن الآمن.`);
  }

  add("measurement_health", "صحة قياس الفتح قبل التوسع",
    f.measurementHealthy == null ? "warn" : f.measurementHealthy ? "ok" : "block",
    f.measurementHealthy == null
      ? "افحص قياس الفتح قبل التوسع: 50 واصلة بلا فتح واحد آخر 48 ساعة يعني القياس مشكوك."
      : f.measurementHealthy
        ? "قياس الفتح طبيعي — قرارات الفتح وعدم الفتح آمنة نسبياً."
        : "قياس الفتح مشكوك — لا توسع ولا تبني خطوات «ما انفتحت» قبل إصلاح التتبع أو الوصول.");

  const kill = (f.killCriteria ?? "").trim();
  add("kill_criteria", "معايير إيقاف مكتوبة قبل الإطلاق",
    kill ? "ok" : "warn",
    kill
      ? `معايير الإيقاف: ${kill}`
      : "اكتب قبل الإطلاق: بعد كم رسالة واصلة، وبأي نسبة رد إيجابي أو اجتماعات، توقف أو تغير. بلا معيار، الحملة تكمل بالقصور الذاتي.");

  return gates;
}

export const launchBlocked = (gates: LaunchGate[]) => gates.some((g) => g.level === "block");
