// In-platform message generation pipeline (owner 2026-12-31): every lead
// gets wording suited to ITS situation. Formula: the lead's problem first
// (from researched, dated evidence), then the solution in outcome language,
// then one easy reply question. Attractive marketing structure, heavy
// lifting by the platform; the user only picks tone/goal and approves a
// sample. Missing evidence is stated, never invented.

export const TONE_OPTIONS = [
  { key: "friendly", label: "ودية وقريبة", desc: "سعودية عامية خفيفة، كأنك تكلم زميل" },
  { key: "professional", label: "مهنية هادية", desc: "رسمية خفيفة بدون تكلف" },
  { key: "direct", label: "مباشرة قصيرة", desc: "أقصر صيغة، تدخل في الموضوع على طول" },
] as const;
export type ToneKey = (typeof TONE_OPTIONS)[number]["key"];

export const FORMULA_STEPS = [
  { title: "مشكلته أولاً", desc: "افتتاحية شخصية بملاحظة مؤكدة عنه، وألم واحد يناسب نشاطه" },
  { title: "بعدين الحل", desc: "سطرين بالكثير بلغة النتيجة، بدون سرد مميزات" },
  { title: "بعدين سؤال سهل", desc: "سؤال واحد يقدر يرد عليه بكلمة، ورابط التفاصيل وإغلاق ثابت" },
] as const;

export type LeadEvidence = {
  name?: string; activity?: string; size?: string; branches?: string;
  observation?: string; source?: string; observedAt?: string;
};

export const MISSING_EVIDENCE_NOTE =
  "ما عندنا معلومة مؤكدة عن هذا العميل، فبنستخدم ألم عام يناسب قطاعه بدون أي ادعاء عنه.";

/** The writing formula every generated message must follow (owner v6). */
export const GENERATION_FORMULA = [
  "افتتاحية قصيرة شخصية فيها ملاحظة مؤكدة عن العميل المحتمل من الدليل المعطى، بدون اتهام وبدون أي ادعاء غير مؤكد.",
  "ألم واحد بس يناسب نشاطه، لا تجمع كل الآلام.",
  "سطرين بالكثير عن الحل بلغة النتيجة اللي يحس فيها، بدون سرد مميزات وبدون سعر.",
  "سؤال واحد سهل الرد عليه.",
  "سطر التفاصيل: إذا حبيتوا الإطلاع على التفاصيل: وبعده رابط التفاصيل.",
  "الإغلاق الثابت: ويسعدنا مكالمة قصيرة لإستعراض التفاصيل. شاكرين وقتكم، ونتشرف بخدمتكم",
  "سعودية عامية موحدة وبشرية، بدون تنوين نهائياً، بدون كلمات أو أفعال مكررة، وبدون ما تبدو مكتوبة بذكاء اصطناعي.",
].join("\n");

export function buildGenerationPrompt(input: {
  offer: string; audience: string; goal: string; tone: ToneKey;
  companyName: string; lead?: LeadEvidence; writingGuide?: string;
}): { system: string; prompt: string; evidenceUsed: boolean } {
  const lead = input.lead ?? {};
  const evidenceLines = [
    lead.name && `الاسم: ${lead.name}`,
    lead.activity && `النشاط: ${lead.activity}`,
    lead.size && `الحجم: ${lead.size}`,
    lead.branches && `الفروع: ${lead.branches}`,
    lead.observation && `ملاحظة مؤكدة: ${lead.observation}${lead.source ? ` (المصدر: ${lead.source}${lead.observedAt ? `، ${lead.observedAt}` : ""})` : ""}`,
  ].filter(Boolean) as string[];
  const evidenceUsed = evidenceLines.length > 0;
  const tone = TONE_OPTIONS.find((t) => t.key === input.tone) ?? TONE_OPTIONS[0];
  const system = [
    "أنت كاتب رسائل استهداف تسويقية جذابة. الصيغة إلزامية:",
    GENERATION_FORMULA,
    input.writingGuide ? `قواعد الرسائل والإرسال:\n${input.writingGuide}` : "",
    "استخدم {{company}} لاسم العميل المحتمل و{{product}} للخدمة. رد بصيغة JSON فقط: {\"subject\":\"...\",\"body\":\"...\"}",
  ].filter(Boolean).join("\n\n");
  const prompt = [
    `الشركة المرسلة: ${input.companyName || "شركتنا"}`,
    `وش نبيع: ${input.offer}`,
    `لمن: ${input.audience}`,
    `هدف الحملة: ${input.goal || "اجتماع قصير مع المهتم"}`,
    `النبرة: ${tone.label} — ${tone.desc}`,
    evidenceUsed
      ? `دليل العميل المحتمل المؤكد، ابن الرسالة عليه:\n${evidenceLines.join("\n")}`
      : `${MISSING_EVIDENCE_NOTE} لا تخترع أي معلومة عنه.`,
    "اكتب موضوع ونص الرسالة الأولى لهذا العميل تحديداً.",
  ].join("\n");
  return { system, prompt, evidenceUsed };
}

/** Deterministic sample preview so the user sees the formula applied to an
 *  example lead before approving; real per-lead variants generate at
 *  approval/dispatch time from each lead's own evidence. */
export function sampleLeadPreview(input: { product: string; audience: string }) {
  return {
    lead: {
      name: "عميل مثال للمقاولات", activity: "مقاولات عامة", branches: "3 فروع",
      observation: "عندهم مشاريع جديدة معلنة هالشهر وموقعهم ما يظهر في بحث قوقل",
      source: "موقع العميل ومنصة مقاول", observedAt: "31/12/2026",
    } as LeadEvidence,
    subject: "طلبات عميل مثال للمقاولات توصلها من وين؟",
    body:
      `السلام عليكم،\nلاحظنا إن عندكم مشاريع جديدة معلنة هالشهر و3 فروع، وموقعكم ما يظهر في بحث قوقل، فطلبات كثيرة ممكن تضيع بين الواتساب والإيميل.\n` +
      `${input.product || "خدمتنا"} يرتب طلباتكم ومشاريعكم من لوحة وحدة ويظهر شركتكم للي يدور عليكم.\n` +
      `طلباتكم تجيكم أكثر من واتساب ولا من الموقع؟\n` +
      `إذا حبيتوا الإطلاع على التفاصيل: [رابط التفاصيل]\n` +
      `ويسعدنا مكالمة قصيرة لإستعراض التفاصيل. شاكرين وقتكم، ونتشرف بخدمتكم`,
  };
}
