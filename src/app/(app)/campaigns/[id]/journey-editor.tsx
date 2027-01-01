"use client";
import { useMemo, useState } from "react";
import {
  Plus, Trash2, Check, Loader2, MousePointerClick, Eye, MailX, Clock, Zap, FileEdit,
  Pencil, Code2, ChevronUp, ChevronDown, Copy, GripVertical, Play, AlertTriangle,
  LogOut, FlaskConical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select, Field } from "@/components/ui/input";
import { saveJourneyAction } from "@/lib/actions/growth-complete";
import { looksLikeHtml, toSafeEmailHtml } from "@/lib/sanitize-html";
import { JOURNEY_TEMPLATES } from "@/lib/growth";
import { validateJourney, simulateJourney, type JourneySimulationEvent } from "@/lib/growth-complete";
import { cn } from "@/lib/utils";

/** Visual journey builder: add / delete / duplicate / reorder (drag or
 *  move buttons), per-step trigger + channel + wait + exit rule, sector
 *  templates, hypothetical-company simulation, and pre-save validation
 *  with Arabic errors that BLOCK a bad save (server enforces it too).
 *  A/B per email step, OFF by default, with A/B preview side by side.
 *  Non-email channels are owner tasks only — never auto-sent. */

type TriggerOn = "clicked" | "opened" | "no_open" | "no_reply";
type DelayUnit = "immediate" | "minutes" | "hours" | "days";
type Channel = "email" | "call" | "whatsapp" | "linkedin";
type Step = {
  id: string;
  name?: string;
  trigger: { on: TriggerOn; afterDays?: number };
  delayMinutes?: number;
  action: "auto_send" | "queue";
  subject?: string;
  body?: string;
  channel?: Channel;
  abTest?: { enabled?: boolean; splitPercentB?: number; subjectB?: string; bodyB?: string };
  whatsappTemplateName?: string;
  whatsappTemplateLanguage?: string;
  inheritAssets?: boolean;
  _delayValue?: number;
  _delayUnit?: DelayUnit;
};

const TRIGGERS: { v: TriggerOn; label: string; timed: boolean; icon: any }[] = [
  { v: "clicked", label: "نقر على رابط", timed: false, icon: MousePointerClick },
  { v: "opened", label: "فتح الرسالة", timed: false, icon: Eye },
  { v: "no_open", label: "لم تُفتح بعد مدّة", timed: true, icon: Clock },
  { v: "no_reply", label: "لم يُرد بعد مدّة", timed: true, icon: MailX },
];
const CHANNEL_LABEL: Record<Channel, string> = {
  email: "بريد", call: "مهمة اتصال", whatsapp: "واتساب يدوي", linkedin: "مهمة LinkedIn",
};
const isTimed = (on: TriggerOn) => on === "no_open" || on === "no_reply";
const EXIT_RULE = "يخرج من المسار فوراً عند: رد بشري من العميل المحتمل أو أي جهة عنده، أو ارتداد، أو حجز اجتماع، أو إيقاف العميل المحتمل — ولا خطوة بعده تشتغل.";

function minutesToUnit(m?: number): { value: number; unit: DelayUnit } {
  const mm = Math.max(0, Number(m) || 0);
  if (mm === 0) return { value: 1, unit: "immediate" };
  if (mm % 1440 === 0) return { value: mm / 1440, unit: "days" };
  if (mm % 60 === 0) return { value: mm / 60, unit: "hours" };
  return { value: mm, unit: "minutes" };
}
function unitToMinutes(value: number, unit: DelayUnit): number {
  const v = Math.max(0, Number(value) || 0);
  if (unit === "immediate") return 0;
  if (unit === "days") return v * 1440;
  if (unit === "hours") return v * 60;
  return v;
}
function newStep(): Step {
  return {
    id: Math.random().toString(36).slice(2, 9), trigger: { on: "clicked" }, delayMinutes: 0,
    action: "queue", channel: "email", subject: "", body: "", inheritAssets: true,
    _delayValue: 1, _delayUnit: "immediate",
  };
}
/** Normalize legacy/seed shapes (ab, delayDays, script) into the contract. */
function normalizeStep(s: any): Step {
  const on = s?.trigger?.on as TriggerOn | undefined;
  const trigger = on && TRIGGERS.some((t) => t.v === on) ? s.trigger : { on: "clicked" as TriggerOn };
  const delayMinutes = s?.delayMinutes ?? (s?.delayDays != null ? Number(s.delayDays) * 1440 : 0);
  const d = minutesToUnit(delayMinutes);
  const ab = s?.abTest ?? s?.ab;
  return {
    id: String(s?.id || Math.random().toString(36).slice(2, 9)),
    name: s?.name ?? "",
    trigger,
    delayMinutes,
    action: s?.action === "auto_send" ? "auto_send" : "queue",
    subject: s?.subject ?? "",
    body: s?.body ?? s?.script ?? "",
    channel: (["email", "call", "whatsapp", "linkedin"].includes(s?.channel) ? s.channel : "email") as Channel,
    abTest: ab ? {
      enabled: !!ab.enabled, splitPercentB: ab.splitPercentB ?? 50,
      subjectB: ab.subjectB ?? "", bodyB: ab.bodyB ?? "",
    } : undefined,
    whatsappTemplateName: s?.whatsappTemplateName,
    whatsappTemplateLanguage: s?.whatsappTemplateLanguage,
    inheritAssets: s?.inheritAssets !== false,
    _delayValue: d.value, _delayUnit: d.unit,
  };
}

const SIM_EVENTS: { key: JourneySimulationEvent; label: string }[] = [
  { key: "opened", label: "فتح الرسالة" },
  { key: "clicked", label: "نقر الرابط" },
  { key: "replied", label: "ردّ" },
  { key: "bounced", label: "ارتدت الرسالة" },
  { key: "booked", label: "حجز اجتماعاً" },
  { key: "none", label: "ما صار شي" },
];

export function JourneyEditor({ campaignId, initialEnabled, initialSteps, isAutoSendCampaign }: {
  campaignId: string; initialEnabled: boolean; initialSteps: any[]; isAutoSendCampaign: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [steps, setSteps] = useState<Step[]>(() => (initialSteps ?? []).map(normalizeStep));
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<Record<number, boolean>>({});
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [simEvents, setSimEvents] = useState<JourneySimulationEvent[]>(["clicked"]);
  const [simRun, setSimRun] = useState(false);

  const upd = (i: number, p: Partial<Step>) => setSteps((s) => s.map((x, idx) => (idx === i ? { ...x, ...p } : x)));
  const updTrigger = (i: number, p: Partial<Step["trigger"]>) =>
    setSteps((s) => s.map((x, idx) => (idx === i ? { ...x, trigger: { ...x.trigger, ...p } } : x)));
  const del = (i: number) => setSteps((s) => s.filter((_, idx) => idx !== i));
  const duplicate = (i: number) => setSteps((s) => {
    const copy = { ...s[i], id: Math.random().toString(36).slice(2, 9), name: s[i].name ? `${s[i].name} (نسخة)` : "" };
    return [...s.slice(0, i + 1), copy, ...s.slice(i + 1)];
  });
  const move = (from: number, to: number) => setSteps((s) => {
    if (to < 0 || to >= s.length || from === to) return s;
    const next = [...s];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  });

  const clean = useMemo(() => steps.map((s) => ({
    id: s.id,
    name: s.name?.trim() || undefined,
    trigger: { on: s.trigger.on, ...(isTimed(s.trigger.on) ? { afterDays: s.trigger.afterDays ?? 3 } : {}) },
    delayMinutes: isTimed(s.trigger.on) ? 0 : unitToMinutes(s._delayValue ?? 1, s._delayUnit ?? "immediate"),
    action: (s.channel ?? "email") !== "email" ? "queue" as const : s.action,
    subject: s.subject ?? "",
    body: s.body ?? "",
    channel: s.channel ?? "email",
    abTest: (s.channel ?? "email") === "email" && s.abTest?.enabled
      ? { enabled: true, splitPercentB: s.abTest.splitPercentB ?? 50, subjectB: s.abTest.subjectB ?? "", bodyB: s.abTest.bodyB ?? "" }
      : undefined,
    whatsappTemplateName: s.channel === "whatsapp" ? (s.whatsappTemplateName || undefined) : undefined,
    whatsappTemplateLanguage: s.channel === "whatsapp" ? (s.whatsappTemplateLanguage || undefined) : undefined,
    inheritAssets: s.inheritAssets !== false,
  })), [steps]);

  const journey = useMemo(() => ({ enabled, steps: clean }), [enabled, clean]);
  const validation = useMemo(() => validateJourney(journey as any), [journey]);
  const errorsByStep = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const e of validation.errors) {
      const k = e.stepId ?? "__journey";
      m.set(k, [...(m.get(k) ?? []), e.message]);
    }
    return m;
  }, [validation]);
  const simulation = useMemo(
    () => (simRun ? simulateJourney(journey as any, simEvents) : null),
    [simRun, journey, simEvents]);

  const save = async () => {
    setSaveError(null);
    if (!validation.ok) {
      setSaveError("ما انحفظ المسار — صلّح الأخطاء الموسومة تحت كل خطوة أولاً.");
      return;
    }
    setPending(true); setSaved(false);
    const fd = new FormData();
    fd.set("campaignId", campaignId);
    fd.set("journey", JSON.stringify(journey));
    try {
      const r: any = await saveJourneyAction(fd);
      if (r?.ok === false) {
        const errs = (r.errors ?? []).map((e: any) => e.message).join(" ");
        setSaveError(errs || "رفض الخادم الحفظ — راجِع الخطوات وحاول مرة ثانية.");
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch {
      setSaveError("تعذّر الحفظ — حدّث الصفحة وحاول مرة ثانية. تعديلاتك المعروضة ما انحفظت.");
    } finally { setPending(false); }
  };

  return (
    <div className="space-y-4">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[16px] border border-border bg-muted/20 px-3 py-2.5 text-sm">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="size-5 accent-[hsl(var(--primary))]" />
        <span className="font-medium">تشغيل المتابعات التلقائية لهالحملة</span>
        <span className={cn("ms-auto rounded-full px-2 py-0.5 text-xs font-extrabold", enabled ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "bg-muted text-muted-foreground")}>
          {enabled ? "مفعّل" : "موقوف"}
        </span>
      </label>

      {!isAutoSendCampaign ? (
        <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
          هذي الحملة مو على اختيار «الذكاء الاصطناعي يعتمد ويرسل»، عشان كذا المتابعة ما تطلع من نفسها؛ بتجهز كمسودة تنتظر قرارك. إذا تبغاها تطلع من نفسها، غير اختيار الحملة من تعديل الحملة.
        </p>
      ) : null}

      {/* Visual map */}
      {steps.length ? (
        <nav aria-label="خريطة المسار" className="overflow-x-auto rounded-[22px] border border-border/70 bg-muted/20 p-3">
          <ol className="flex min-w-max items-stretch gap-2">
            {steps.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2">
                <div className={cn("w-44 rounded-[22px] border bg-card p-2.5", errorsByStep.has(s.id) ? "border-destructive/50" : "border-border")}>
                  <div className="text-xs font-bold text-primary">
                    خطوة {i + 1} · {CHANNEL_LABEL[s.channel ?? "email"]}{s.abTest?.enabled ? " · A/B شغال" : ""}
                  </div>
                  <div className="mt-0.5 truncate text-xs font-bold">{s.name || s.subject || "خطوة بدون اسم"}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {TRIGGERS.find((t) => t.v === s.trigger.on)?.label}{isTimed(s.trigger.on) ? ` (${s.trigger.afterDays ?? 3} يوم)` : ""}
                    {!isTimed(s.trigger.on) && (s._delayUnit ?? "immediate") !== "immediate" ? ` · انتظار ${s._delayValue} ${{ minutes: "دقيقة", hours: "ساعة", days: "يوم" }[s._delayUnit as string]}` : ""}
                  </div>
                  {errorsByStep.has(s.id) ? <div className="mt-1 text-xs font-bold text-destructive">فيها خطأ يمنع الحفظ</div> : null}
                </div>
                {i < steps.length - 1 ? <span aria-hidden className="text-muted-foreground">←</span> : null}
              </li>
            ))}
            <li className="flex items-center">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                <LogOut className="size-3.5" aria-hidden />خروج فوري عند الرد أو الارتداد أو الحجز
              </span>
            </li>
          </ol>
        </nav>
      ) : (
        <p className="rounded-[22px] border border-dashed border-border px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          ما فيه خطوات للحين. أضف خطوة تحت أو طبّق قالباً قطاعياً، وبتظهر خريطة المسار هنا.
        </p>
      )}

      {(errorsByStep.get("__journey") ?? []).map((m) => (
        <p key={m} role="alert" className="flex items-start gap-1.5 rounded-lg bg-destructive/10 px-3 py-2 text-[13px] font-semibold text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{m}
        </p>
      ))}

      {/* Steps */}
      <div className="space-y-3">
        {steps.map((s, i) => {
          const timed = isTimed(s.trigger.on);
          const T = TRIGGERS.find((t) => t.v === s.trigger.on)!;
          const channel = s.channel ?? "email";
          const stepErrors = errorsByStep.get(s.id) ?? [];
          return (
            <div key={s.id}
              draggable
              onDragStart={() => setDragIdx(i)}
              onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
              onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
              onDrop={(e) => { e.preventDefault(); if (dragIdx != null) move(dragIdx, i); setDragIdx(null); setOverIdx(null); }}
              className={cn("space-y-3 rounded-[22px] border bg-gradient-to-b from-muted/30 to-transparent p-3.5 transition-all",
                stepErrors.length ? "border-destructive/50" : "border-border",
                dragIdx === i && "opacity-40", overIdx === i && dragIdx !== i && "ring-4 ring-primary/15 border-primary/50")}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="cursor-grab text-muted-foreground" title="اسحب لإعادة الترتيب" aria-hidden><GripVertical className="size-5" /></span>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                <Input value={s.name ?? ""} onChange={(e) => upd(i, { name: e.target.value })} placeholder="اسم الخطوة" aria-label={`اسم الخطوة ${i + 1}`} className="min-h-11 min-w-40 flex-1 text-sm" />
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ${channel !== "email" ? "bg-muted text-muted-foreground" : s.action === "auto_send" ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-800 dark:text-amber-300"}`}>
                  {channel !== "email" ? <FileEdit className="size-3.5" aria-hidden /> : s.action === "auto_send" ? <Zap className="size-3.5" aria-hidden /> : <FileEdit className="size-3.5" aria-hidden />}
                  {channel !== "email" ? "مهمة لك" : s.action === "auto_send" ? "إرسال آلي" : "مسودة للمراجعة"}
                </span>
                <span className="flex shrink-0 gap-1">
                  <Button type="button" variant="ghost" size="icon" className="size-11" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`نقل الخطوة ${i + 1} قبل اللي قبلها`} title="نقل لأعلى"><ChevronUp className="size-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="size-11" disabled={i === steps.length - 1} onClick={() => move(i, i + 1)} aria-label={`نقل الخطوة ${i + 1} بعد اللي بعدها`} title="نقل لأسفل"><ChevronDown className="size-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="size-11" onClick={() => duplicate(i)} aria-label={`تكرار الخطوة ${i + 1}`} title="تكرار الخطوة"><Copy className="size-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-destructive" onClick={() => del(i)} aria-label={`حذف الخطوة ${i + 1}`} title="حذف الخطوة"><Trash2 className="size-4" /></Button>
                </span>
              </div>

              {stepErrors.map((m) => (
                <p key={m} role="alert" className="flex items-start gap-1.5 rounded-lg bg-destructive/10 px-3 py-2 text-[13px] font-semibold text-destructive">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{m}
                </p>
              ))}

              {/* WHEN + WAIT */}
              <div className="space-y-2 rounded-[16px] border border-border/60 bg-background/60 p-2.5">
                <div className="flex items-center gap-1 text-xs font-bold text-muted-foreground"><T.icon className="size-3.5 text-primary" aria-hidden />متى تطلع هذي الخطوة؟ وكم ننتظر؟</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Field label="شرط التشغيل" htmlFor={`trig-${s.id}`}>
                    <Select id={`trig-${s.id}`} value={s.trigger.on} onChange={(e) => updTrigger(i, { on: e.target.value as TriggerOn })} className="min-h-11 w-full text-sm">
                      {TRIGGERS.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
                    </Select>
                  </Field>
                  {timed ? (
                    <Field label="بعد كم يوم من آخر إرسال؟ (1–90)" htmlFor={`after-${s.id}`}>
                      <Input id={`after-${s.id}`} type="number" min={1} max={90} value={s.trigger.afterDays ?? 3}
                        onChange={(e) => updTrigger(i, { afterDays: Number(e.target.value) })} className="min-h-11 w-full text-sm" />
                    </Field>
                  ) : (
                    <div className="flex items-end gap-1.5">
                      <div className="flex-1">
                        <Field label="الانتظار بعد الحدث" htmlFor={`delay-unit-${s.id}`}>
                          <Select id={`delay-unit-${s.id}`} value={s._delayUnit ?? "immediate"} onChange={(e) => upd(i, { _delayUnit: e.target.value as DelayUnit })} className="min-h-11 w-full text-sm">
                            <option value="immediate">فوراً</option>
                            <option value="minutes">بعد دقائق</option>
                            <option value="hours">بعد ساعات</option>
                            <option value="days">بعد أيام</option>
                          </Select>
                        </Field>
                      </div>
                      {s._delayUnit && s._delayUnit !== "immediate" ? (
                        <Input type="number" min={1} value={s._delayValue ?? 1} aria-label="قيمة الانتظار"
                          onChange={(e) => upd(i, { _delayValue: Math.max(1, Number(e.target.value) || 1) })} className="min-h-11 w-24 text-sm" />
                      ) : null}
                    </div>
                  )}
                </div>
                <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                  <LogOut className="mt-0.5 size-3.5 shrink-0" aria-hidden /><span><b>شرط الخروج:</b> {EXIT_RULE}</span>
                </p>
              </div>

              {/* CHANNEL + ACTION */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field label="قناة الخطوة" htmlFor={`channel-${s.id}`}>
                  <Select id={`channel-${s.id}`} value={channel}
                    onChange={(e) => {
                      const ch = e.target.value as Channel;
                      upd(i, { channel: ch, ...(ch !== "email" ? { action: "queue" as const, abTest: undefined } : {}) });
                    }}
                    className="min-h-11 w-full text-sm">
                    <option value="email">بريد</option>
                    <option value="call">مهمة اتصال — ما نتصل تلقائياً</option>
                    <option value="whatsapp">واتساب يدوي — مهمة ونص جاهز ورابط</option>
                    <option value="linkedin">مهمة LinkedIn</option>
                  </Select>
                </Field>
                {channel === "email" ? (
                  <Field label="وش يصير عند تشغيلها؟" htmlFor={`action-${s.id}`}>
                    <Select id={`action-${s.id}`} value={s.action} onChange={(e) => upd(i, { action: e.target.value as Step["action"] })} className="min-h-11 w-full text-sm">
                      <option value="queue">مسودة للمراجعة — ما تطلع إلا بقرارك</option>
                      <option value="auto_send">إرسال آلي — ضمن حدود ونافذة الحملة</option>
                    </Select>
                  </Field>
                ) : (
                  <p className="self-end rounded-lg bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                    هذي القناة تنشئ مهمة لك بنص جاهز في «المتابعة والمواعيد»، ولا ترسل شيئاً من نفسها أبداً.
                    {channel === "whatsapp" ? " واتساب يدوي برابط حتى تفعّل المزود من الإعدادات." : ""}
                  </p>
                )}
              </div>

              {channel === "whatsapp" ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Field label="اسم قالب واتساب المعتمد (للمزود، اختياري)" htmlFor={`wa-tpl-${s.id}`}>
                    <Input id={`wa-tpl-${s.id}`} value={s.whatsappTemplateName ?? ""} dir="ltr"
                      onChange={(e) => upd(i, { whatsappTemplateName: e.target.value })} className="min-h-11 text-sm" placeholder="template_name" />
                  </Field>
                  <Field label="لغة القالب" htmlFor={`wa-lang-${s.id}`}>
                    <Input id={`wa-lang-${s.id}`} value={s.whatsappTemplateLanguage ?? ""} dir="ltr"
                      onChange={(e) => upd(i, { whatsappTemplateLanguage: e.target.value })} className="min-h-11 text-sm" placeholder="ar" />
                  </Field>
                </div>
              ) : null}

              {/* CONTENT */}
              {channel === "email" ? (
                <Field label="موضوع الرسالة" htmlFor={`subject-${s.id}`}>
                  <Input id={`subject-${s.id}`} value={s.subject ?? ""} onChange={(e) => upd(i, { subject: e.target.value })} placeholder="موضوع واضح وقصير" className="min-h-11 text-sm" />
                </Field>
              ) : null}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {looksLikeHtml(s.body ?? "") ? <><Code2 className="size-3" aria-hidden />HTML</> : <><Pencil className="size-3" aria-hidden />نص</>}
                    {channel !== "email" ? " — نص المهمة الجاهز" : ""}
                  </span>
                  <button type="button" onClick={() => setPreviewing((p) => ({ ...p, [i]: !p[i] }))}
                    className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-bold text-primary hover:underline">
                    {previewing[i] ? <><Pencil className="size-3.5" aria-hidden />تحرير</> : <><Eye className="size-3.5" aria-hidden />معاينة</>}
                  </button>
                </div>
                {previewing[i] ? (
                  <div className="min-h-[4.5rem] rounded-[16px] border border-border bg-background px-3 py-2 text-sm leading-relaxed [&_p]:my-1 [&_a]:text-primary [&_a]:underline"
                    dir="auto" dangerouslySetInnerHTML={{ __html: toSafeEmailHtml(s.body ?? "") || "<span style='color:#999'>لا محتوى</span>" }} />
                ) : (
                  <Textarea value={s.body ?? ""} onChange={(e) => upd(i, { body: e.target.value })} rows={3} dir="auto" className="text-sm"
                    aria-label={channel === "email" ? `نص رسالة الخطوة ${i + 1}` : `نص مهمة الخطوة ${i + 1}`}
                    placeholder={channel === "email" ? "نص الرسالة — فقرات قصيرة، بلا توقيع (المنصة تضيفه)." : "النص الجاهز اللي بيظهر لك في المهمة — اكتبه بصوتك."} />
                )}
              </div>

              {/* A/B */}
              {channel === "email" ? (
                <div className="space-y-2">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[16px] border border-border px-3 text-sm font-bold">
                    <input type="checkbox" checked={!!s.abTest?.enabled} className="size-5 accent-[hsl(var(--primary))]"
                      onChange={(e) => {
                        const on = e.target.checked;
                        // Safe activation: A/B runs on ONE follow-up step only.
                        // Turning it on here turns it off on every other step,
                        // so the owner can never split two variables at once.
                        setSteps((all) => all.map((x, idx) => idx === i
                          ? { ...x, abTest: { ...x.abTest, enabled: on, splitPercentB: x.abTest?.splitPercentB ?? 50 } }
                          : on && x.abTest?.enabled ? { ...x, abTest: { ...x.abTest, enabled: false } } : x));
                      }} />
                    <FlaskConical className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden aria-hidden />
                    اختبار A/B على هذي الخطوة
                    <span className="text-xs font-semibold text-muted-foreground">مطفأ افتراضياً — خطوة متابعة واحدة فقط، والتفعيل قرارك من هنا</span>
                  </label>
                  {s.abTest?.enabled ? (
                    <div className="space-y-2 rounded-[16px] border border-primary/25 bg-primary/[0.04] p-3">
                      <div className="space-y-1.5 text-xs leading-relaxed">
                        <p>
                          <b>خطوة المالك الواحدة للتفعيل:</b> فعّل هذا المفتاح على خطوة متابعة واحدة، اكتب موضوع/مقدمة B، احفظ المسار — وبس.
                          تفعيله هنا يطفيه تلقائياً عن أي خطوة ثانية، عشان ما تختبر متغيرين بوقت واحد.
                        </p>
                        <p>
                          النسخة B تغيّر <b>الموضوع و/أو المقدمة المخصصة فقط</b> ضمن صيغة v5 —
                          النص التسويقي الثابت والرابط والخاتمة ما تتغير بين النسختين أبداً، فالفرق المقاس هو أثر الموضوع/المقدمة وحده.
                          التوزيع ثابت لكل عميل محتمل فما تتغير نسخته.
                        </p>
                        <p className="rounded-lg bg-amber-500/[0.08] px-2.5 py-2">
                          <b>تحذير عينة:</b> لا تحكم على فائز من أرقام صغيرة. الحكم على <b>الرد أولاً ثم النقر</b> (الفتح مؤشر ضعيف بسبب حماية الخصوصية)،
                          ولا قرار قبل عينة كافية لكل نسخة ودلالة إحصائية بثقة 95% — قبلها النتيجة «لسا ما تكفي» مهما بان فرق.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <label htmlFor={`ab-split-${s.id}`} className="text-sm font-bold">نسبة النسخة B</label>
                        <input id={`ab-split-${s.id}`} type="range" min={5} max={95} step={5}
                          value={s.abTest.splitPercentB ?? 50}
                          onChange={(e) => upd(i, { abTest: { ...s.abTest, splitPercentB: Number(e.target.value) } })}
                          className="min-h-11 flex-1 accent-[hsl(var(--primary))]" />
                        <span className="flex items-center gap-1 text-sm font-extrabold tabular-nums">
                          <Input type="number" min={5} max={95} value={s.abTest.splitPercentB ?? 50} aria-label="نسبة النسخة B بالمئة"
                            onChange={(e) => upd(i, { abTest: { ...s.abTest, splitPercentB: Number(e.target.value) } })}
                            className="min-h-11 w-20 text-sm" />%
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">النسخة A تأخذ {100 - (s.abTest.splitPercentB ?? 50)}%</span>
                      </div>
                      <Field label="موضوع النسخة B" htmlFor={`subject-b-${s.id}`}>
                        <Input id={`subject-b-${s.id}`} value={s.abTest.subjectB ?? ""} className="min-h-11 text-sm"
                          onChange={(e) => upd(i, { abTest: { ...s.abTest, subjectB: e.target.value } })} placeholder="موضوع مختلف عن A" />
                      </Field>
                      <Field label="مقدمة النسخة B فقط (اختياري)" htmlFor={`body-b-${s.id}`}>
                        <Textarea id={`body-b-${s.id}`} value={s.abTest.bodyB ?? ""} rows={2} dir="auto" className="text-sm"
                          onChange={(e) => upd(i, { abTest: { ...s.abTest, bodyB: e.target.value } })}
                          placeholder="مقدمة مخصصة قصيرة بس — أو اتركها فارغة لاختبار الموضوع فقط. النص الثابت بعدها ما يتغير." />
                      </Field>
                      {(s.abTest.bodyB ?? "").length > 280 ? (
                        <p role="alert" className="rounded-lg bg-amber-500/[0.08] px-2.5 py-2 text-xs leading-relaxed">
                          مقدمة B طويلة ({(s.abTest.bodyB ?? "").length} حرف) — الاختبار الآمن مقدمة قصيرة فقط؛ النص التسويقي الثابت بصيغة v5 يبقى كما هو ولا يُعاد كتابته هنا.
                        </p>
                      ) : null}
                      <div className="grid gap-2 sm:grid-cols-2" aria-label="معاينة النسختين">
                        {[
                          { label: "النسخة A — الموضوع والمقدمة فوق", subject: s.subject, body: s.body },
                          { label: "النسخة B — موضوع/مقدمة فقط، والنص الثابت نفسه", subject: s.abTest.subjectB || s.subject, body: s.abTest.bodyB || s.body },
                        ].map((v) => (
                          <div key={v.label} className="rounded-[16px] border border-border bg-card p-3">
                            <div className="text-xs font-extrabold text-primary">{v.label}</div>
                            <div className="mt-1 text-sm font-bold" dir="auto">{v.subject || "(بلا موضوع)"}</div>
                            <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground" dir="auto">
                              {(v.body || "").replace(/<[^>]+>/g, " ").trim() || "(بلا نص)"}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {channel === "email" ? (
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={s.inheritAssets !== false} onChange={(e) => upd(i, { inheritAssets: e.target.checked })} className="size-5 accent-[hsl(var(--primary))]" />
                  أرفِق مرفقات تروح مع كل رسالة (البروشور/الصور) مع هذه الخطوة
                </label>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Templates */}
      <div className="space-y-2 rounded-[22px] border border-dashed border-border p-3">
        <div className="text-sm font-extrabold">قوالب قطاعية جاهزة — تطبق كخطوات تقدر تعدلها قبل الحفظ</div>
        <div className="flex flex-wrap gap-2">
          {JOURNEY_TEMPLATES.map((t) => (
            <Button key={t.id} type="button" variant="outline" size="sm" className="min-h-11" title={t.description}
              onClick={() => setSteps(t.steps.map((st) => normalizeStep({ ...st, trigger: { ...st.trigger }, action: "queue" })))}>
              {t.name} <span className="text-xs text-muted-foreground">({t.sector})</span>
            </Button>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          تطبيق قالب يستبدل الخطوات المعروضة هنا فقط، ولا يحفظ ولا يرسل حتى تضغط «حفظ المسار». نصوص القالب الفارغة تحتاج تعبئتها قبل الحفظ.
        </p>
      </div>

      {/* Simulation */}
      <div className="space-y-2 rounded-[22px] border border-border/70 bg-muted/20 p-3">
        <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
          <Play className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden aria-hidden />معاينة محاكاة — عميل محتمل افتراضي
          <span className="text-xs font-semibold text-muted-foreground">اختر وش صار معها وشوف وش بيشتغل ووش بيوقف، بدون أي إرسال</span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="أحداث العميل المحتمل الافتراضي">
          {SIM_EVENTS.map((e) => {
            const on = simEvents.includes(e.key);
            return (
              <button key={e.key} type="button" aria-pressed={on}
                onClick={() => setSimEvents((prev) => on ? prev.filter((x) => x !== e.key) : [...prev.filter((x) => x !== "none" && e.key !== "none"), e.key])}
                className={cn("inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                  on ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary")}>
                {e.label}
              </button>
            );
          })}
          <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => setSimRun(true)}>
            <Play className="size-4" aria-hidden />شغّل المحاكاة
          </Button>
        </div>
        {simulation ? (
          steps.length ? (
            <ol className="space-y-1.5">
              {simulation.steps.map((st, i) => (
                <li key={st.stepId} className={cn("flex flex-wrap items-center gap-2 rounded-[16px] border px-3 py-2 text-sm",
                  st.outcome === "fires" ? "border-emerald-500/40 bg-emerald-500/[0.05]"
                    : st.outcome === "exits" ? "border-destructive/40 bg-destructive/[0.04]"
                    : "border-border/60 bg-card opacity-80")}>
                  <span className="font-extrabold tabular-nums">{i + 1}.</span>
                  <span className="font-bold">{st.name}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">{CHANNEL_LABEL[st.channel as Channel] ?? st.channel}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-extrabold",
                    st.outcome === "fires" ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                      : st.outcome === "exits" ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground")}>
                    {st.outcome === "fires" ? "بتشتغل" : st.outcome === "exits" ? "خروج — ما تشتغل" : "بتتخطى"}
                  </span>
                  <span className="w-full text-[13px] leading-relaxed text-muted-foreground sm:w-auto sm:flex-1">{st.detail}</span>
                </li>
              ))}
              {simulation.exitReason ? (
                <li className="rounded-lg bg-emerald-500/10 px-3 py-2 text-[13px] font-bold text-emerald-800 dark:text-emerald-200">{simulation.exitReason}</li>
              ) : null}
            </ol>
          ) : (
            <p className="text-sm leading-relaxed text-muted-foreground">ما فيه خطوات تحاكيها — أضف خطوة أولاً.</p>
          )
        ) : null}
      </div>

      {/* Save bar */}
      {!validation.ok ? (
        <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-destructive/10 px-3 py-2 text-[13px] font-semibold text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          فيه {validation.errors.length} {validation.errors.length === 1 ? "خطأ" : "أخطاء"} تمنع الحفظ — موسومة تحت خطواتها فوق. صلّحها وبيتفعل زر الحفظ.
        </p>
      ) : null}
      {saveError ? <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] font-semibold text-destructive">{saveError}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={steps.length >= 12}
          onClick={() => setSteps((s) => [...s, newStep()])}>
          <Plus className="size-4" aria-hidden />إضافة خطوة{steps.length >= 12 ? " (الحد 12)" : ""}
        </Button>
        <Button type="button" size="sm" className="min-h-11" disabled={pending || !validation.ok} onClick={save}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}حفظ المسار
        </Button>
        {saved ? <span role="status" className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700 dark:text-emerald-300"><Check className="size-4" aria-hidden />حُفظ المسار</span> : null}
        <span className="text-xs text-muted-foreground tabular-nums">{steps.length} من 12 خطوة</span>
      </div>
    </div>
  );
}
