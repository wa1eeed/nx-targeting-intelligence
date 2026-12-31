"use client";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Circle, ArrowLeft, ArrowRight, Plus, Trash2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WhatIsThis } from "@/components/ui/what-is-this";
import { FORMULA_STEPS, TONE_OPTIONS, sampleLeadPreview, MISSING_EVIDENCE_NOTE } from "@/lib/message-generation";
import { saveCampaignAction } from "@/lib/actions/campaigns";
import { CAMPAIGN_MODE_COPY, CAMPAIGN_MODE_QUESTION } from "@/lib/campaign-mode-copy";
import {
  WIZARD_STEPS, WIZARD_DEFAULTS, MESSAGE_TEMPLATES, DEFAULT_JOURNEY_STEPS,
  JOURNEY_TRIGGER_COPY, MAX_WIZARD_FOLLOWUPS,
  validateWizardStep, wizardProgress, wizardExtraInstructions,
  wizardJourney, wizardJourneySummary, wizardReviewSentence,
  type CampaignWizardDraft, type WizardStepKey, type WizardJourneyStep,
} from "@/lib/saas-readiness";
import type { SchedulingConfig } from "@/lib/services/scheduling";

const DRAFT_KEY = "isales-campaign-wizard-draft";

/**
 * Guided campaign launch (SaaS phase 1): a new tenant launches from the
 * platform alone — offer, target, message, limits, review. Draft autosaves
 * locally; the campaign is created stopped/draft unless the owner explicitly
 * confirms launch on the review step with limits/window/approval shown.
 */
export function CampaignWizard({
  scheduling, offerings, companyName, aiEnabled = false,
}: {
  scheduling: SchedulingConfig;
  offerings: { name: string; description?: string }[];
  companyName: string;
  aiEnabled?: boolean;
}) {
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState("");
  const [step, setStep] = useState(0);
  const [touched, setTouched] = useState(false);
  const [d, setD] = useState<CampaignWizardDraft>({
    ...WIZARD_DEFAULTS,
    product: offerings[0]?.name ?? "",
    dailyLimit: scheduling.campaignDailyLimit || WIZARD_DEFAULTS.dailyLimit,
    hourlyLimit: scheduling.campaignHourlyLimit || WIZARD_DEFAULTS.hourlyLimit,
    windowStart: scheduling.windowStart, windowEnd: scheduling.windowEnd,
    firstSubject: MESSAGE_TEMPLATES[0].subject, firstBody: MESSAGE_TEMPLATES[0].body,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setD((prev) => ({ ...prev, ...JSON.parse(raw) }));
    } catch { /* fresh draft */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* ignore */ }
  }, [d]);

  const set = (patch: Partial<CampaignWizardDraft>) => setD((p) => ({ ...p, ...patch }));
  const stepKey = WIZARD_STEPS[step].key as WizardStepKey;
  const errors = useMemo(() => validateWizardStep(stepKey, d), [stepKey, d]);
  const progress = wizardProgress(d);
  const next = () => { setTouched(true); if (!errors.length) { setStep((s) => Math.min(s + 1, 4)); setTouched(false); } };
  const back = () => { setStep((s) => Math.max(s - 1, 0)); setTouched(false); };
  const pickTemplate = (key: string) => {
    const t = MESSAGE_TEMPLATES.find((x) => x.key === key);
    if (t) set({ templateKey: key, firstSubject: t.subject, firstBody: t.body,
      journeyType: t.journeyType,
      journeySteps: t.journeyType === "sequence" ? DEFAULT_JOURNEY_STEPS : d.journeySteps });
  };
  const setJourneyStep = (id: string, patch: Partial<WizardJourneyStep>) =>
    set({ journeySteps: d.journeySteps.map((x) => x.id === id ? { ...x, ...patch } : x) });
  const addJourneyStep = () => {
    if (d.journeySteps.length >= MAX_WIZARD_FOLLOWUPS) return;
    set({ journeySteps: [...d.journeySteps, {
      id: `wz-step-${Date.now()}`, trigger: "no_reply", enabled: true,
      delayValue: 7, delayUnit: "days",
      subject: "متابعة قصيرة يا {{company}}",
      body: "السلام عليكم،\nحبينا نتابع معكم بخصوص {{product}}. إذا يناسبكم، نرتب مكالمة قصيرة ونشرح التفاصيل.",
    }] });
  };
  const writeWithAi = async () => {
    setAiBusy(true); setAiNote("");
    try {
      const { generateWizardMessageAction } = await import("@/lib/actions/wizard-ai");
      const r = await generateWizardMessageAction({
        product: d.product, targetDescription: d.targetDescription,
        objective: d.objective, companyName, tone: d.tone,
      });
      if (r.ok && r.subject && r.body) {
        set({ firstSubject: r.subject, firstBody: r.body, templateKey: "custom" });
        setAiNote(r.message);
      } else setAiNote(r.message);
    } catch { setAiNote("ما قدرنا نولد الرسالة الحين. اكتبها بنفسك أو اختر قالب، وجرّب مرة ثانية بعد شوي."); }
    setAiBusy(false);
  };
  const preview = (d.firstBody || "")
    .replaceAll("{{company}}", "عميلنا المحتمل")
    .replaceAll("{{product}}", d.product || "خدمتنا");

  return (
    <form action={saveCampaignAction} className="space-y-5">
      {/* Hidden mapping into the existing campaign save action. */}
      <input type="hidden" name="name" value={d.name} />
      <input type="hidden" name="product" value={d.product} />
      <input type="hidden" name="objective" value={d.objective} />
      <input type="hidden" name="targetDescription" value={d.targetDescription} />
      <input type="hidden" name="geoMarket" value={d.geoMarket} />
      <input type="hidden" name="targetingCriteria" value={d.targetingCriteria} />
      <input type="hidden" name="exclusionCriteria" value={d.exclusionCriteria} />
      <input type="hidden" name="extraInstructions" value={wizardExtraInstructions(d)} />
      <input type="hidden" name="mode" value={d.mode} />
      <input type="hidden" name="status" value="Draft" />
      <input type="hidden" name="priority" value="Medium" />
      <input type="hidden" name="followupEnabled" value={d.journeyType === "sequence" ? "on" : ""} />
      <input type="hidden" name="journey" value={JSON.stringify(wizardJourney(d))} />
      <input type="hidden" name="sched_campaignDailyLimit_mode" value="custom" />
      <input type="hidden" name="sched_campaignDailyLimit" value={d.dailyLimit} />
      <input type="hidden" name="sched_campaignHourlyLimit_mode" value="custom" />
      <input type="hidden" name="sched_campaignHourlyLimit" value={d.hourlyLimit} />
      <input type="hidden" name="sched_windowStart_mode" value="custom" />
      <input type="hidden" name="sched_windowStart" value={d.windowStart} />
      <input type="hidden" name="sched_windowEnd_mode" value="custom" />
      <input type="hidden" name="sched_windowEnd" value={d.windowEnd} />

      <div className="rounded-xl border border-primary/20 bg-primary/[0.04] p-4 text-sm leading-relaxed">
        <p className="font-bold">إطلاق حملة في خمس خطوات قصيرة:</p>
        <p>تقول وش تبيع ولمن، ونحدد من نستهدف، ونكتب الرسالة ورحلتها، ونضبط حدود الإرسال والاعتماد.</p>
        <p>في النهاية تراجع ملخص الحملة وتختار: <b>جرّب بلا إرسال</b> كمسودة، أو أطلقها فعلياً. ما يطلع أي رسالة قبل تأكيدك.</p>
      </div>
      <div aria-live="polite">
        <p className="text-base font-extrabold">الخطوة {step + 1} من 5: {WIZARD_STEPS[step].label}</p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{WIZARD_STEPS[step].outcome}</p>
      </div>
      <ol className="flex flex-wrap gap-2" aria-label="خطوات إطلاق الحملة">
        {WIZARD_STEPS.map((s, i) => {
          const done = i < 4 && validateWizardStep(s.key, d).length === 0;
          return (
            <li key={s.key}>
              <button type="button" onClick={() => { setStep(i); setTouched(false); }}
                aria-current={i === step ? "step" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-bold ${i === step ? "border-primary bg-accent/60" : "border-border hover:border-primary/40"}`}>
                {done ? <CheckCircle2 className="size-4 text-emerald-600" /> : <Circle className="size-4 text-muted-foreground" />}
                {i + 1}. {s.label}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="text-[13px] text-muted-foreground">اكتمل {progress.done} من {progress.total} خطوات. مسودتك تنحفظ تلقائياً في متصفحك، وتقدر ترجع لها أي وقت.</p>

      {stepKey === "offer" && (
        <Card>
          <CardHeader><CardTitle>وش تبيع في هذي الحملة؟</CardTitle>
            <CardDescription>حددها هنا لهالحملة نفسها، وهذا يغلب كتالوج الخدمات في الإعدادات. الكتالوج اختياري ومو لازم تعبيه.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2"><Field label="اسم الحملة"><Input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="مثال: استهداف عملاء جدد" /></Field></div>
            <Field label="وش تبيع في هذي الحملة؟" hint={offerings.length ? "اكتبها بنفسك، أو اختر من كتالوج خدماتك تحت" : "اكتب الخدمة أو المنتج اللي تسوقه هالحملة"}>
              <Input value={d.product} onChange={(e) => set({ product: e.target.value })} placeholder="مثال: موقع ولوحة تحكم للفروع" />
              {offerings.length > 0 && (
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {offerings.map((o) => (
                    <button key={o.name} type="button" onClick={() => set({ product: o.name })}
                      aria-pressed={d.product === o.name}
                      className={`min-h-11 rounded-full border px-3 text-[13px] font-bold ${d.product === o.name ? "border-primary bg-accent/60" : "border-border hover:border-primary/40"}`}>
                      {o.name}
                    </button>
                  ))}
                </span>
              )}
            </Field>
            <Field label="السوق الجغرافي"><Input value={d.geoMarket} onChange={(e) => set({ geoMarket: e.target.value })} placeholder="مثال: السعودية" /></Field>
            <Field label="لمن تبيع؟" hint="صِف العميل المحتمل المناسب بجملة وحدة">
              <Textarea value={d.targetDescription} onChange={(e) => set({ targetDescription: e.target.value })} rows={2} />
            </Field>
            <Field label="هدف الحملة"><Textarea value={d.objective} onChange={(e) => set({ objective: e.target.value })} rows={2} placeholder="مثال: اجتماعات مع عملاء مهتمين" /></Field>
          </CardContent>
        </Card>
      )}

      {stepKey === "target" && (
        <Card>
          <CardHeader><CardTitle>من نستهدف <WhatIsThis text="مصدر العملاء المحتملين: بحث ذكي يدور عليهم، أو قائمتك الخاصة، أو الموجودين عندك في المنصة أصلاً." /></CardTitle><CardDescription>اختر مصدر العملاء المحتملين، وبعدها معايير الاختيار.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="مصدر الاستهداف">
              {[
                { v: "smart_search", t: "بحث ذكي", s: "المنصة تدور على عملاء محتملين يناسبون معاييرك" },
                { v: "upload_list", t: "قائمتي الخاصة", s: "الصق أسماء أو بريد عملاء تعرفهم" },
                { v: "existing_leads", t: "عملائي الحاليون", s: "من العملاء المحتملين الموجودين في المنصة" },
              ].map((o) => (
                <label key={o.v} className={`cursor-pointer rounded-[10px] border p-3.5 text-sm ${d.source === o.v ? "border-primary bg-accent/60 ring-1 ring-primary/30" : "border-border hover:border-primary/40"}`}>
                  <span className="flex items-center gap-2 font-bold">
                    <input type="radio" name="wizard-source" checked={d.source === o.v} onChange={() => set({ source: o.v as CampaignWizardDraft["source"] })} className="size-4" />{o.t}
                  </span>
                  <span className="mt-1 block text-[13px] text-muted-foreground">{o.s}</span>
                </label>
              ))}
            </div>
            {d.source === "upload_list" && (
              <Field label="قائمتك" hint="اسم أو بريد في كل سطر">
                <Textarea value={d.uploadList} onChange={(e) => set({ uploadList: e.target.value })} rows={5} dir="auto" />
              </Field>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="معايير الاستهداف" hint="وش العلامات اللي تدل إنه يحتاجك؟">
                <Textarea value={d.targetingCriteria} onChange={(e) => set({ targetingCriteria: e.target.value })} rows={3} />
              </Field>
              <Field label="وش نستبعد؟"><Textarea value={d.exclusionCriteria} onChange={(e) => set({ exclusionCriteria: e.target.value })} rows={3} /></Field>
            </div>
          </CardContent>
        </Card>
      )}

      {stepKey === "message" && (
        <Card>
          <CardHeader><CardTitle>الرسالة والرحلة</CardTitle>
            <CardDescription>أول قرار: رسالة وحدة ولا سلسلة متابعة؟ وبعدها قالب الرسالة الأولى ونصها ومعاينتها.</CardDescription></CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="نوع الرحلة">
              {[
                { v: "single" as const, t: "رسالة وحدة", s: "تنرسل الرسالة الأولى بس، ما فيه أي متابعة بعدها." },
                { v: "sequence" as const, t: "سلسلة متابعة (ننصح فيها)", s: "رسالة أولى وبعدها متابعات حسب تفاعل العميل المحتمل، وتوقف لحالها إذا رد." },
              ].map((o) => (
                <label key={o.v} className={`cursor-pointer rounded-[10px] border p-3.5 text-sm ${d.journeyType === o.v ? "border-primary bg-accent/60 ring-1 ring-primary/30" : "border-border hover:border-primary/40"}`}>
                  <span className="flex items-center gap-2 font-bold">
                    <input type="radio" name="wizard-journey-type" checked={d.journeyType === o.v}
                      onChange={() => set({ journeyType: o.v })} className="size-4" />{o.t}
                  </span>
                  <span className="mt-1 block text-[13px] text-muted-foreground">{o.s}</span>
                </label>
              ))}
            </div>

            <div>
              <p className="mb-2 text-sm font-bold">صيغة كل رسالة: مشكلته أولاً، بعدين الحل، بعدين سؤال سهل</p>
              <ol className="grid gap-2 sm:grid-cols-3">
                {FORMULA_STEPS.map((f, i) => (
                  <li key={f.title} className="rounded-[10px] border border-border bg-muted/30 p-3">
                    <p className="text-sm font-bold">{i + 1}. {f.title}</p>
                    <p className="mt-1 text-[13px] text-muted-foreground">{f.desc}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-[13px] text-muted-foreground">
                كل عميل محتمل توصله صياغة تناسب وضعه من دليله المؤكد (نشاطه وحجمه وفروعه وملاحظة موثقة بمصدرها وتاريخها).
                أنت تختار النبرة والهدف وتعتمد العينة، والمنصة تولد نسخة كل عميل وقت الاعتماد. {MISSING_EVIDENCE_NOTE}
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="نبرة الرسالة">
              {TONE_OPTIONS.map((t) => (
                <label key={t.key} className={`cursor-pointer rounded-[10px] border p-3.5 text-sm ${d.tone === t.key ? "border-primary bg-accent/60 ring-1 ring-primary/30" : "border-border hover:border-primary/40"}`}>
                  <span className="flex items-center gap-2 font-bold">
                    <input type="radio" name="wizard-tone" checked={d.tone === t.key}
                      onChange={() => set({ tone: t.key })} className="size-4" />{t.label}
                  </span>
                  <span className="mt-1 block text-[13px] text-muted-foreground">{t.desc}</span>
                </label>
              ))}
            </div>
            {(() => { const sample = sampleLeadPreview({ product: d.product, audience: d.targetDescription }); return (
              <div className="rounded-[10px] border border-primary/25 bg-primary/[0.04] p-4" aria-label="عينة رسالة شخصية">
                <p className="text-[13px] font-bold text-muted-foreground">عينة على عميل محتمل مثال — اعتمد الأسلوب والمنصة تطبقه على كل عميل بدليله</p>
                <p className="mt-2 text-[13px]">
                  الدليل: <mark className="rounded bg-amber-200/70 px-1 dark:bg-amber-800/60">{sample.lead.observation}</mark>
                  {" "}({sample.lead.source}، {sample.lead.observedAt}) · {sample.lead.activity} · {sample.lead.branches}
                </p>
                <p className="mt-2 font-bold">{sample.subject}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{sample.body}</p>
              </div> ); })()}
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="قالب الرسالة">
              {MESSAGE_TEMPLATES.map((t) => (
                <label key={t.key} className={`cursor-pointer rounded-[10px] border p-3.5 text-sm ${d.templateKey === t.key ? "border-primary bg-accent/60 ring-1 ring-primary/30" : "border-border hover:border-primary/40"}`}>
                  <span className="flex items-center gap-2 font-bold">
                    <input type="radio" name="wizard-template" checked={d.templateKey === t.key} onChange={() => pickTemplate(t.key)} className="size-4" />{t.label}
                  </span>
                  <span className="mt-1 block text-[13px] text-muted-foreground">{t.desc}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" disabled={!aiEnabled || aiBusy} onClick={writeWithAi}>
                <Sparkles className="size-4" />{aiBusy ? "يكتب الرسالة..." : "اكتب لي الرسالة بالذكاء"}
              </Button>
              <span className="text-[13px] text-muted-foreground">
                {aiEnabled
                  ? "يولد مسودة من وش تبيع ولمن، وتقدر تعدلها. تمر ببوابة التدقيق اللغوي قبل ما تكمل."
                  : "ما فيه مزود ذكاء مربوط للحين: اربطه من الإعدادات ← مزودو الذكاء الاصطناعي، أو اكتب الرسالة بنفسك أو اختر قالب فوق."}
              </span>
            </div>
            {aiNote && <p role="status" className="rounded-[10px] border border-border bg-muted/40 p-3 text-sm">{aiNote}</p>}

            <Field label="موضوع الرسالة الأولى"><Input value={d.firstSubject} onChange={(e) => set({ firstSubject: e.target.value })} /></Field>
            <Field label="نص الرسالة الأولى" hint="استخدم {{company}} لاسم العميل المحتمل و{{product}} لخدمتك. التدقيق اللغوي يفحصها قبل ما تكمل.">
              <Textarea value={d.firstBody} onChange={(e) => set({ firstBody: e.target.value })} rows={6} />
            </Field>
            <div className="rounded-[10px] border border-border bg-muted/40 p-4" aria-label="معاينة الرسالة">
              <p className="text-[13px] font-bold text-muted-foreground">معاينة مثل ما توصل العميل المحتمل</p>
              <p className="mt-2 font-bold">{d.firstSubject.replaceAll("{{company}}", "عميلنا المحتمل")}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{preview}</p>
            </div>

            <div aria-label="خط الرحلة">
              <p className="mb-2 flex items-center gap-1.5 text-sm font-bold">
                خط الرحلة
<WhatIsThis text="كل خطوة تنرسل بس إذا تحقق شرطها، وكلها تمر ببوابة التدقيق اللغوي وطريقة الاعتماد اللي اخترتها في خطوة الحدود." />
              </p>
              <ol className="relative space-y-3 border-s-2 border-border ps-5">
                <li className="relative">
                  <span className="absolute -start-[27px] top-1 size-3 rounded-full bg-primary" aria-hidden />
                  <p className="text-sm font-bold">الرسالة الأولى</p>
                  <p className="text-[13px] text-muted-foreground">تنرسل أول ما يجي دور العميل المحتمل داخل حدودك ووقت الإرسال.</p>
                </li>
                {d.journeyType === "single" ? (
                  <li className="relative">
                    <span className="absolute -start-[27px] top-1 size-3 rounded-full bg-muted-foreground/50" aria-hidden />
                    <p className="text-sm font-bold">خلاص، ما فيه أي متابعة بعدها</p>
                    <p className="text-[13px] text-muted-foreground">إذا ما رد، ما نرسل له شيء ثاني من هالحملة.</p>
                  </li>
                ) : d.journeySteps.map((st) => (
                  <li key={st.id} className="relative">
                    <span className={`absolute -start-[27px] top-1 size-3 rounded-full ${st.enabled ? "bg-primary" : "bg-muted-foreground/40"}`} aria-hidden />
                    <div className={`rounded-[10px] border p-3.5 ${st.enabled ? "border-border" : "border-border opacity-60"}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold">
                          <input type="checkbox" checked={st.enabled}
                            onChange={(e) => setJourneyStep(st.id, { enabled: e.target.checked })}
                            className="size-5 accent-[hsl(var(--primary))]" />
                          {JOURNEY_TRIGGER_COPY[st.trigger]}
                        </label>
                        <span className="text-[13px] text-muted-foreground">بعد</span>
                        <Input type="number" min={1} value={st.delayValue} aria-label="المدة"
                          onChange={(e) => setJourneyStep(st.id, { delayValue: Number(e.target.value) })}
                          className="w-20" disabled={!st.enabled} />
                        <select value={st.delayUnit} aria-label="وحدة المدة" disabled={!st.enabled}
                          onChange={(e) => setJourneyStep(st.id, { delayUnit: e.target.value as WizardJourneyStep["delayUnit"] })}
                          className="min-h-11 rounded-[10px] border border-input bg-background px-2 text-sm">
                          <option value="hours">ساعة</option>
                          <option value="days">يوم</option>
                        </select>
                        <select value={st.trigger} aria-label="شرط الخطوة" disabled={!st.enabled}
                          onChange={(e) => setJourneyStep(st.id, { trigger: e.target.value as WizardJourneyStep["trigger"] })}
                          className="min-h-11 rounded-[10px] border border-input bg-background px-2 text-sm">
                          {(Object.keys(JOURNEY_TRIGGER_COPY) as WizardJourneyStep["trigger"][]).map((k) => (
                            <option key={k} value={k}>{JOURNEY_TRIGGER_COPY[k]}</option>
                          ))}
                        </select>
                        <Button type="button" variant="ghost" size="sm" className="min-h-11"
                          aria-label="احذف هالخطوة"
                          onClick={() => set({ journeySteps: d.journeySteps.filter((x) => x.id !== st.id) })}>
                          <Trash2 className="size-4" />احذف
                        </Button>
                      </div>
                      {st.enabled && (
                        <div className="mt-3 space-y-3">
                          <Field label="موضوع هالخطوة">
                            <Input value={st.subject} onChange={(e) => setJourneyStep(st.id, { subject: e.target.value })} />
                          </Field>
                          <Field label="نص هالخطوة">
                            <Textarea value={st.body} rows={4} onChange={(e) => setJourneyStep(st.id, { body: e.target.value })} />
                          </Field>
                          <p className="whitespace-pre-wrap rounded-[10px] bg-muted/40 p-3 text-[13px] leading-relaxed text-muted-foreground">
                            معاينة: {st.subject.replaceAll("{{company}}", "عميلنا المحتمل")} — {st.body.replaceAll("{{company}}", "عميلنا المحتمل").replaceAll("{{product}}", d.product || "خدمتنا")}
                          </p>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
              {d.journeyType === "sequence" && (
                <div className="mt-3 space-y-2">
                  <Button type="button" variant="outline" disabled={d.journeySteps.length >= MAX_WIZARD_FOLLOWUPS} onClick={addJourneyStep}>
                    <Plus className="size-4" />أضف خطوة متابعة
                    {d.journeySteps.length >= MAX_WIZARD_FOLLOWUPS ? ` (الحد ${MAX_WIZARD_FOLLOWUPS} في المعالج)` : ""}
                  </Button>
                  <p className="rounded-[10px] border border-border bg-muted/40 p-3 text-[13px] leading-relaxed">
                    إذا رد العميل المحتمل أو ارتدت رسالته أو ألغى الاشتراك، توقف السلسلة لحالها وما تنرسل أي خطوة بعدها.
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {stepKey === "limits" && (
        <Card>
          <CardHeader><CardTitle>حدود الإرسال والاعتماد <WhatIsThis text="الحدود تحمي نطاقك من الحظر والسبام: أقصى رسائل باليوم والساعة وداخل وقت الإرسال بس. وطريقة الاعتماد تحدد مين يوافق على الرسالة قبل ما تطلع." /></CardTitle>
            <CardDescription>قيم جاهزة وآمنة للبداية، عدّلها إذا تبغى. تقدر تغيرها بعدين من الحملة.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <Field label={CAMPAIGN_MODE_QUESTION}>
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={CAMPAIGN_MODE_QUESTION}>
                {(Object.keys(CAMPAIGN_MODE_COPY) as CampaignWizardDraft["mode"][]).map((m) => (
                  <label key={m} className={`cursor-pointer rounded-[10px] border p-3.5 text-sm ${d.mode === m ? "border-primary bg-accent/60 ring-1 ring-primary/30" : "border-border hover:border-primary/40"}`}>
                    <span className="flex items-center gap-2 font-bold">
                      <input type="radio" name="wizard-mode" checked={d.mode === m} onChange={() => set({ mode: m })} className="size-4" />
                      {CAMPAIGN_MODE_COPY[m].title}
                    </span>
                    <span className="mt-1 block text-[13px] text-muted-foreground">{CAMPAIGN_MODE_COPY[m].desc}</span>
                  </label>
                ))}
              </div>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="أقصى رسائل باليوم"><Input type="number" min={1} max={500} value={d.dailyLimit} onChange={(e) => set({ dailyLimit: Number(e.target.value) })} /></Field>
              <Field label="أقصى رسائل بالساعة"><Input type="number" min={1} max={100} value={d.hourlyLimit} onChange={(e) => set({ hourlyLimit: Number(e.target.value) })} /></Field>
              <Field label="نبدأ الإرسال من"><Input type="time" value={d.windowStart} onChange={(e) => set({ windowStart: e.target.value })} /></Field>
              <Field label="نوقف الإرسال عند"><Input type="time" value={d.windowEnd} onChange={(e) => set({ windowEnd: e.target.value })} /></Field>
            </div>
          </CardContent>
        </Card>
      )}

      {stepKey === "review" && (
        <Card>
          <CardHeader><CardTitle>مراجعة وإطلاق</CardTitle>
            <CardDescription>الحملة تنشأ موقوفة كمسودة. ما يطلع أي رسالة إلا إذا أكدت الإطلاق هنا، وبعدها داخل الحدود والوقت اللي اخترتها.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <p className="rounded-xl border border-primary/20 bg-primary/[0.04] p-4 text-sm font-semibold leading-relaxed">{wizardReviewSentence(d)}</p>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {[
                ["الحملة", d.name || "—"], ["وش تبيع", d.product || "—"],
                ["لمن", d.targetDescription || "—"],
                ["مصدر الاستهداف", d.source === "smart_search" ? "بحث ذكي" : d.source === "upload_list" ? "قائمتك الخاصة" : "عملاؤك الحاليون"],
                ["القالب", MESSAGE_TEMPLATES.find((t) => t.key === d.templateKey)?.label ?? "نصك الخاص"],
                ["الرحلة", wizardJourneySummary(d)],
                ["الاعتماد", CAMPAIGN_MODE_COPY[d.mode].title],
                ["الحد اليومي", `${d.dailyLimit} رسالة`], ["الحد الساعي", `${d.hourlyLimit} رسالة`],
                ["نافذة الإرسال", `${d.windowStart} إلى ${d.windowEnd}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-[10px] border border-border p-3">
                  <dt className="text-[13px] font-bold text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-[10px] border border-border p-3.5 text-sm">
              <input type="checkbox" checked={d.confirmed} onChange={(e) => set({ confirmed: e.target.checked })} className="mt-0.5 size-5 accent-[hsl(var(--primary))]" />
              <span>راجعت الحدود ونافذة الإرسال وطريقة الاعتماد، وأوافق على إطلاق الحملة داخلها.</span>
            </label>
          </CardContent>
        </Card>
      )}

      {touched && errors.length > 0 && (
        <div role="alert" className="rounded-[10px] border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <ul className="list-disc space-y-1 ps-5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-md md:bottom-4">
        {step > 0 && (
          <Button type="button" variant="outline" onClick={back}><ArrowRight className="size-4" />رجوع</Button>
        )}
        {step < 4 && (
          <Button type="button" onClick={next}>التالي: {WIZARD_STEPS[step + 1].label}<ArrowLeft className="size-4" /></Button>
        )}
        {step === 4 && (
          <>
            <Button type="submit" name="intent" value="draft" variant="outline">جرّب بلا إرسال (مسودة)</Button>
            <Button type="submit" name="intent" value="activate" disabled={!d.confirmed || errors.length > 0}
              onClick={() => { try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } }}>
              أكّد وأطلق الحملة
            </Button>
          </>
        )}
        <span className="text-[13px] text-muted-foreground">ما يطلع شيء من المعالج بدون تأكيدك في خطوة المراجعة.</span>
      </div>
    </form>
  );
}
