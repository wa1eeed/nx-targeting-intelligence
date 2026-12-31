// Self-serve SaaS readiness, phase 1 (owner 2026-12-31): iSales will be
// white-label SaaS sold by subscription; a company must run everything
// from the platform itself, MCP is a power layer, never a requirement.
// Pure logic here (wizard validation, first-run checklist, settings
// completeness) so it is unit-tested without a database.

import { evaluateProofreading } from "./proofreading";

export const WIZARD_STEPS = [
  { key: "offer", label: "وش تبيع ولمن", outcome: "نعرف وش تسوق هالحملة ولمن، عشان كل شي بعدها ينبني عليه." },
  { key: "target", label: "من نستهدف", outcome: "نحدد من وين يجي العملاء المحتملون وبأي معايير نختارهم." },
  { key: "message", label: "الرسالة والرحلة", outcome: "نكتب الرسالة ونقرر: رسالة وحدة ولا سلسلة متابعة." },
  { key: "limits", label: "حدود الإرسال والاعتماد", outcome: "نضبط كم رسالة تطلع ومتى، ومين يوافق عليها قبل ما تطلع." },
  { key: "review", label: "مراجعة وإطلاق", outcome: "تشوف ملخص الحملة كامل، وتقرر: تجربة بلا إرسال أو إطلاق فعلي." },
] as const;
export type WizardStepKey = (typeof WIZARD_STEPS)[number]["key"];

/** One follow-up step the user shapes in the wizard (plain Arabic UI). */
export type WizardJourneyStep = {
  id: string;
  trigger: "clicked" | "no_open" | "no_reply";
  enabled: boolean;
  delayValue: number;
  delayUnit: "hours" | "days";
  subject: string;
  body: string;
};
export const MAX_WIZARD_FOLLOWUPS = 5;
export const JOURNEY_TRIGGER_COPY: Record<WizardJourneyStep["trigger"], string> = {
  clicked: "ضغط الرابط في الرسالة",
  no_open: "ما انفتحت الرسالة",
  no_reply: "ما جاء رد (ختامية)",
};
/** Recommended sequence (owner journey, 2026-12-30): click 18h, no-open 3d, closing 12d. */
export const DEFAULT_JOURNEY_STEPS: WizardJourneyStep[] = [
  { id: "wz-clicked", trigger: "clicked", enabled: true, delayValue: 18, delayUnit: "hours",
    subject: "شكرا لاهتمامكم يا {{company}}",
    body: "السلام عليكم،\nشكرا لاطلاعكم على التفاصيل. إذا حبيتوا، نرتب مكالمة قصيرة نشرح فيها {{product}} على وضعكم نفسه.\nيناسبكم هالأسبوع؟" },
  { id: "wz-no-open", trigger: "no_open", enabled: true, delayValue: 3, delayUnit: "days",
    subject: "فكرة ثانية ل{{company}}",
    body: "السلام عليكم،\nيمكن رسالتنا الأولى ما وصلتكم في وقت مناسب. {{product}} يساعدكم تختصرون الوقت وترتبون شغلكم من مكان واحد.\nهل نرسل لكم التفاصيل؟" },
  { id: "wz-final", trigger: "no_reply", enabled: true, delayValue: 12, delayUnit: "days",
    subject: "آخر متابعة منا يا {{company}}",
    body: "السلام عليكم،\nهذي آخر متابعة منا بخصوص {{product}}. إذا الموضوع ما يناسبكم الحين، علمونا وما عاد نراسلكم.\nوإذا حبيتوا التفاصيل، ردوا علينا ونتشرف بخدمتكم." },
];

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
  journeyType: "single" | "sequence";
  tone: "friendly" | "professional" | "direct";
  journeySteps: WizardJourneyStep[];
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
  journeyType: "sequence", journeySteps: DEFAULT_JOURNEY_STEPS, tone: "friendly",
  mode: "ManualApproval", dailyLimit: 50, hourlyLimit: 20,
  windowStart: "07:00", windowEnd: "15:00", confirmed: false,
};

/** Built-in first-message templates a new tenant can pick without MCP. */
export const MESSAGE_TEMPLATES = [
  {
    key: "short_direct", journeyType: "sequence", label: "قصيرة ومباشرة",
    desc: "تعريف سريع، ألم واحد، وسؤال سهل الرد. الأفضل للبداية.",
    subject: "فكرة قصيرة ل{{company}}",
    body: "السلام عليكم،\nلاحظنا نشاطكم وحبينا نعرض عليكم {{product}} باختصار: يساعدكم تختصرون الوقت وترفعون المبيعات بدون تعقيد.\nهل يناسبكم نشرحها في مكالمة قصيرة؟",
  },
  {
    key: "value_intro", journeyType: "sequence", label: "تعريفية بالقيمة",
    desc: "تشرح وش تقدمون وليش يفرق، بدون إطالة.",
    subject: "{{product}} ل{{company}}",
    body: "السلام عليكم،\nنقدم {{product}} لمن يبغى نتيجة واضحة بدون ما تزود فريقها.\nإذا حبيتوا، نرسل لكم التفاصيل ونرتب مكالمة قصيرة.",
  },
  {
    key: "question_first", journeyType: "single", label: "سؤال أولاً",
    desc: "تبدأ بسؤال عن وضع العميل المحتمل الحالي، أخف نبرة. رسالة وحدة بدون متابعة.",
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
    if (d.journeyType === "sequence") {
      const steps = d.journeySteps ?? [];
      const on = steps.filter((x) => x.enabled);
      if (!on.length) errors.push("اخترت سلسلة متابعة: فعّل خطوة متابعة وحدة على الأقل، أو اختر «رسالة وحدة».");
      if (steps.length > MAX_WIZARD_FOLLOWUPS)
        errors.push(`أقصى خطوات متابعة في المعالج ${MAX_WIZARD_FOLLOWUPS}، عشان ما نزعج العميل المحتمل. تقدر تضيف أكثر من صفحة الحملة بعدين.`);
      for (const st of on) {
        const label = JOURNEY_TRIGGER_COPY[st.trigger];
        const max = st.delayUnit === "hours" ? 720 : 90;
        if (!(st.delayValue >= 1 && st.delayValue <= max))
          errors.push(`خطوة «${label}»: المدة لازم تكون بين 1 و${max} ${st.delayUnit === "hours" ? "ساعة" : "يوم"}.`);
        if (!has(st.subject) || !has(st.body))
          errors.push(`خطوة «${label}»: اكتب موضوعها ونصها، أو طفّها.`);
        const p2 = evaluateProofreading({ subject: st.subject, body: st.body });
        if (!p2.ok) errors.push(...p2.reasons.map((r) => `خطوة «${label}»: ` + r.replace(/^proofreading_\w+:\s*/, "")));
      }
    }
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

/** Map the wizard journey choice onto the campaign journey the engine runs.
 *  Single = journey disabled, no steps, no follow-up ever. Sequence = only
 *  enabled steps, queued through the same approval/proofreading gates. */
export function wizardJourney(d: CampaignWizardDraft) {
  if (d.journeyType === "single") return { enabled: false, steps: [] as unknown[] };
  const steps = (d.journeySteps ?? []).filter((x) => x.enabled).slice(0, MAX_WIZARD_FOLLOWUPS).map((x) => ({
    id: x.id,
    name: JOURNEY_TRIGGER_COPY[x.trigger],
    channel: "email" as const,
    trigger: x.trigger === "clicked"
      ? { on: x.trigger }
      : { on: x.trigger, afterDays: x.delayUnit === "days" ? x.delayValue : Math.max(1, Math.ceil(x.delayValue / 24)) },
    ...(x.trigger === "clicked"
      ? { delayMinutes: x.delayValue * (x.delayUnit === "hours" ? 60 : 1440) }
      : {}),
    action: "queue" as const,
    subject: x.subject, body: x.body,
  }));
  return { enabled: steps.length > 0, steps };
}

export function wizardJourneySummary(d: CampaignWizardDraft): string {
  if (d.journeyType === "single") return "رسالة وحدة، ما فيه أي متابعة بعدها";
  const on = (d.journeySteps ?? []).filter((x) => x.enabled);
  const parts = on.map((x) => `${JOURNEY_TRIGGER_COPY[x.trigger]} بعد ${x.delayValue} ${x.delayUnit === "hours" ? "ساعة" : "يوم"}`);
  return `سلسلة متابعة: رسالة أولى + ${on.length} ${on.length === 1 ? "خطوة" : "خطوات"} (${parts.join("، ")})`;
}

/** Campaign offer wins over the optional settings catalog: free text typed
 *  in the wizard is the offer; catalog is only a picker when it exists. */
export function resolveWizardOffer(
  d: Pick<CampaignWizardDraft, "product">,
  catalog: { name: string; description?: string }[] = [],
): { offer: string; fromCatalog: boolean; description?: string } {
  const offer = d.product.trim();
  const hit = catalog.find((o) => o.name.trim() === offer);
  return { offer, fromCatalog: !!hit, description: hit?.description };
}

/** One plain summary sentence for the review screen. */
export function wizardReviewSentence(d: CampaignWizardDraft): string {
  const journey = d.journeyType === "single" ? "رسالة وحدة بدون متابعة" : wizardJourneySummary(d);
  return `بنستهدف ${d.targetDescription.trim() || "عملاء محتملين"} بعرض «${d.product.trim() || "خدمتك"}»، ${journey}، بحد ${d.dailyLimit} رسالة باليوم من ${d.windowStart} إلى ${d.windowEnd}.`;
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
    d.product.trim() ? `وش تبيع هذي الحملة: ${d.product.trim()} — هذا يغلب كتالوج الخدمات في الإعدادات، فلا تستبدله بخدمة ثانية.` : "",
    source,
    tpl ? `قالب الرسالة الأولى المختار: ${tpl.label}. الموضوع: ${d.firstSubject || tpl.subject}` : "",
    d.firstBody ? `نص الرسالة الأولى المعتمد من المستخدم:\n${d.firstBody}` : "",
    `الرحلة اللي اختارها المستخدم: ${wizardJourneySummary(d)}. إذا رد العميل المحتمل أو ارتدت رسالته أو ألغى الاشتراك توقف السلسلة لحالها. كل رسالة تمر ببوابة التدقيق اللغوي قبل الاعتماد.`,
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
    { key: "offer", label: "وش نبيع ولمن", hint: "اختياري: كتالوج خدماتك إذا عندك أكثر من خدمة، أو حددها داخل كل حملة", done: true, href: "/settings#business" },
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
    // Offerings catalog is optional (owner 2026-12-31): a single-offer
    // campaign defines its offer in the wizard, so an empty catalog
    // never makes this section incomplete.
    business: !input.companyProfileDone
      ? inc("ملف شركتك ناقص", "يظهر في رسائلك ويوجه الاستهداف")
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
