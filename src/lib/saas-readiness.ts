// Self-serve SaaS readiness, phase 1 (owner 2026-12-31): iSales will be
// white-label SaaS sold by subscription; a company must run everything
// from the platform itself, MCP is a power layer, never a requirement.
// Pure logic here (wizard validation, first-run checklist, settings
// completeness) so it is unit-tested without a database.

import { evaluateProofreading } from "./proofreading";

export const WIZARD_STEPS = [
  { key: "offer", label: "وش تبيع ولمن" },
  { key: "target", label: "من نستهدف" },
  { key: "message", label: "الرسالة والرحلة" },
  { key: "limits", label: "حدود الإرسال والاعتماد" },
  { key: "review", label: "مراجعة وإطلاق" },
] as const;
export type WizardStepKey = (typeof WIZARD_STEPS)[number]["key"];

export type CampaignWizardDraft = {
  name: string;
  product: string;
  objective: string;
  targetDescription: string;
  geoMarket: string;
  source: "smart_search" | "upload_list" | "existing_leads";
  uploadList: string;
  targetingCriteria: string;
  exclusionCriteria: string;
  templateKey: string;
  firstSubject: string;
  firstBody: string;
  mode: "ManualApproval" | "RestrictedAutoSend" | "ResearchOnly";
  dailyLimit: number;
  hourlyLimit: number;
  windowStart: string;
  windowEnd: string;
  confirmed: boolean;
};

export const WIZARD_DEFAULTS: CampaignWizardDraft = {
  name: "", product: "", objective: "", targetDescription: "", geoMarket: "",
  source: "smart_search", uploadList: "", targetingCriteria: "", exclusionCriteria: "",
  templateKey: "short_direct", firstSubject: "", firstBody: "",
  mode: "ManualApproval", dailyLimit: 50, hourlyLimit: 20,
  windowStart: "07:00", windowEnd: "15:00", confirmed: false,
};

/** Built-in first-message templates a new tenant can pick without MCP. */
export const MESSAGE_TEMPLATES = [
  {
    key: "short_direct", label: "قصيرة ومباشرة",
    desc: "تعريف سريع، ألم واحد، وسؤال سهل الرد. الأفضل للبداية.",
    subject: "فكرة قصيرة ل{{company}}",
    body: "السلام عليكم،\nلاحظنا نشاطكم وحبينا نعرض عليكم {{product}} باختصار: يساعدكم تختصرون الوقت وترفعون المبيعات بدون تعقيد.\nهل يناسبكم نشرحها في مكالمة قصيرة؟",
  },
  {
    key: "value_intro", label: "تعريفية بالقيمة",
    desc: "تشرح وش تقدمون وليش يفرق، بدون إطالة.",
    subject: "{{product}} ل{{company}}",
    body: "السلام عليكم،\nنقدم {{product}} لمن يبغى نتيجة واضحة بدون ما تزود فريقها.\nإذا حبيتوا، نرسل لكم التفاصيل ونرتب مكالمة قصيرة.",
  },
  {
    key: "question_first", label: "سؤال أولاً",
    desc: "تبدأ بسؤال عن وضع العميل المحتمل الحالي، أخف نبرة.",
    subject: "سؤال سريع يا {{company}}",
    body: "السلام عليكم،\nكيف تديرون طلباتكم الحين؟ عندنا {{product}} يرتبها من مكان واحد.\nإذا الموضوع يهمكم، ردوا علينا ونشرح لكم.",
  },
] as const;

const has = (v: string) => v.trim().length > 0;

/** Human Arabic errors for one wizard step; empty = step complete. */
export function validateWizardStep(step: WizardStepKey, d: CampaignWizardDraft): string[] {
  const errors: string[] = [];
  if (step === "offer") {
    if (!has(d.name)) errors.push("اكتب اسم الحملة، أي اسم يميزها عندك.");
    if (!has(d.product)) errors.push("وش تبيع؟ اكتب الخدمة أو المنتج اللي تسوقه هالحملة.");
    if (!has(d.targetDescription)) errors.push("لمن تبيع؟ صِف العميل المحتمل المناسب بجملة وحدة.");
  }
  if (step === "target") {
    if (d.source === "upload_list" && !has(d.uploadList))
      errors.push("الصق قائمة العملاء المحتملين أو بريدهم، أو غيّر مصدر الاستهداف.");
    if (d.source === "smart_search" && !has(d.targetingCriteria))
      errors.push("اكتب معايير الاستهداف: وش العلامات اللي تدل إن العميل المحتمل يحتاجك؟");
  }
  if (step === "message") {
    if (!MESSAGE_TEMPLATES.some((t) => t.key === d.templateKey) && !has(d.firstBody))
      errors.push("اختر قالب رسالة أو اكتب رسالتك الأولى.");
    const proof = evaluateProofreading({ subject: d.firstSubject, body: d.firstBody });
    if (!proof.ok) errors.push(...proof.reasons.map((r) => r.replace(/^proofreading_\w+:\s*/, "")));
  }
  if (step === "limits") {
    if (!(d.dailyLimit >= 1 && d.dailyLimit <= 500)) errors.push("الحد اليومي لازم يكون بين 1 و500 رسالة.");
    if (!(d.hourlyLimit >= 1 && d.hourlyLimit <= 100)) errors.push("الحد الساعي لازم يكون بين 1 و100 رسالة.");
    if (d.hourlyLimit > d.dailyLimit) errors.push("الحد الساعي ما يقدر يكون أكبر من الحد اليومي.");
    if (!/^\d{2}:\d{2}$/.test(d.windowStart) || !/^\d{2}:\d{2}$/.test(d.windowEnd) || d.windowEnd <= d.windowStart)
      errors.push("نافذة الإرسال: وقت الانتهاء لازم يكون بعد وقت البداية.");
  }
  if (step === "review") {
    for (const s of WIZARD_STEPS.slice(0, 4)) errors.push(...validateWizardStep(s.key, d));
    if (!d.confirmed) errors.push("أكّد إنك راجعت الحدود ونافذة الإرسال وطريقة الاعتماد قبل الإطلاق.");
  }
  return errors;
}

export function wizardProgress(d: CampaignWizardDraft): { done: number; total: number } {
  const done = WIZARD_STEPS.slice(0, 4).filter((s) => validateWizardStep(s.key, d).length === 0).length;
  return { done, total: 4 };
}

/** Compose the campaign briefing the platform/AI reads, from wizard answers. */
export function wizardExtraInstructions(d: CampaignWizardDraft): string {
  const tpl = MESSAGE_TEMPLATES.find((t) => t.key === d.templateKey);
  const source = d.source === "upload_list"
    ? `مصدر الاستهداف: قائمة رفعها المستخدم:\n${d.uploadList.trim()}`
    : d.source === "existing_leads"
      ? "مصدر الاستهداف: العملاء المحتملون الموجودون في المنصة."
      : "مصدر الاستهداف: بحث ذكي حسب معايير الاستهداف.";
  return [
    source,
    tpl ? `قالب الرسالة الأولى المختار: ${tpl.label}. الموضوع: ${d.firstSubject || tpl.subject}` : "",
    d.firstBody ? `نص الرسالة الأولى المعتمد من المستخدم:\n${d.firstBody}` : "",
    "الرحلة: رسالة أولى، متابعة إذا انضغط الرابط، متابعة إذا ما انفتحت، ورسالة ختامية. كل رسالة تمر ببوابة التدقيق اللغوي قبل الاعتماد.",
  ].filter(Boolean).join("\n\n");
}

// ── First-run checklist (home) ──────────────────────────────────────────────
export type SetupState = {
  companyProfileDone: boolean;
  offerDone: boolean;
  emailConnected: boolean;
  campaignCount: number;
  reviewedMessageCount: number;
};
export type SetupStep = { key: string; label: string; hint: string; done: boolean; href: string };

export function firstRunChecklist(s: SetupState): SetupStep[] {
  return [
    { key: "profile", label: "أكمل ملف شركتك", hint: "اسم شركتك ووش تسوي، تظهر في رسائلك", done: s.companyProfileDone, href: "/settings#business" },
    { key: "offer", label: "وش نبيع ولمن", hint: "خدمة وحدة على الأقل مع وصفها", done: s.offerDone, href: "/settings#business" },
    { key: "email", label: "اربط بريد الإرسال", hint: "المرسل وعنوان الرد عشان تطلع رسائلك", done: s.emailConnected, href: "/settings#sending" },
    { key: "campaign", label: "أنشئ أول حملة", hint: "معالج قصير: وش تبيع، لمن، والرسالة", done: s.campaignCount > 0, href: "/campaigns/new" },
    { key: "review", label: "راجع أول رسائل", hint: "اعتمد أول رسالة قبل ما تطلع", done: s.reviewedMessageCount > 0, href: "/messages" },
  ];
}
export function setupComplete(s: SetupState): boolean {
  return firstRunChecklist(s).every((x) => x.done);
}

// ── Settings completeness ───────────────────────────────────────────────────
export type SectionStatus = { state: "complete" | "incomplete" | "optional"; missing?: string; why?: string };

export function settingsCompleteness(input: {
  companyProfileDone: boolean;
  offeringsCount: number;
  emailConnected: boolean;
  senderDone: boolean;
  guideDone: boolean;
  templatesCount: number;
  campaignCount: number;
  mcpConnected: boolean;
  storageReady: boolean;
}): Record<string, SectionStatus> {
  const inc = (missing: string, why: string): SectionStatus => ({ state: "incomplete", missing, why });
  const ok: SectionStatus = { state: "complete" };
  const opt = (why: string): SectionStatus => ({ state: "optional", why });
  return {
    setup: input.emailConnected ? ok : inc("بريد الإرسال ما انربط", "بدونه ما تطلع أي رسالة"),
    business: !input.companyProfileDone
      ? inc("ملف شركتك ناقص", "يظهر في رسائلك ويوجه الاستهداف")
      : input.offeringsCount === 0
        ? inc("ما فيه خدمة أو منتج", "الذكاء يختار العميل المحتمل ويكتب الرسالة بناء عليها")
        : ok,
    writing: input.guideDone ? ok : inc("دليل الرسائل فاضي", "يضبط نبرة رسائلك وقواعدها"),
    landing: opt("اختياري: صفحات عرض لروابط رسائلك"),
    templates: input.templatesCount > 0 ? ok : opt("اختياري: قوالب مرجعية تسرع كتابة الرسائل"),
    scheduling: ok,
    sending: input.senderDone ? ok : inc("المرسل أو عنوان الرد ناقص", "العميل المحتمل يحتاج يعرف من أرسل ووين يرد"),
    deliverability: input.emailConnected ? ok : inc("بريد الإرسال ما انربط", "سلامة الإرسال تراقب الارتداد والشكاوى"),
    booking: opt("اختياري: رابط حجز اجتماع للمهتمين"),
    whatsapp: opt("اختياري: تواصل واتساب بعد الاهتمام"),
    phone: opt("اختياري: مكالمات وتسجيلها"),
    triggers: opt("اختياري: إشارات شراء سعودية"),
    connect: input.mcpConnected ? ok : opt("اختياري: ربط أي مساعد ذكاء اصطناعي عبر MCP، المنصة تشتغل بدونه"),
    providers: opt("اختياري: مفاتيح مزودي ذكاء اصطناعي من حسابك، معطلة افتراضياً"),
    apikeys: opt("اختياري: مفاتيح لأنظمتك الثانية توصل للمنصة برمجياً"),
    connectors: opt("اختياري: مزامنة المهتمين مع CRM"),
    webhooks: opt("اختياري: إشعارات لأنظمتك الثانية"),
    storage: input.storageReady ? ok : opt("اختياري: رفع صور وأنشطة لرسائلك"),
    tools: ok,
    sounds: opt("اختياري: تنبيهات صوتية"),
    danger: opt("حذف البيانات، لا تستخدمه إلا وانت متأكد"),
  };
}
