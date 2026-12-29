"use client";
import { useState } from "react";
import { Plus, Trash2, Check, Loader2, MousePointerClick, Eye, MailX, Clock, Zap, FileEdit, Pencil, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { saveCampaignJourneyAction } from "@/lib/actions/campaigns";
import { looksLikeHtml, toSafeEmailHtml } from "@/lib/sanitize-html";
import { JOURNEY_TEMPLATES } from "@/lib/growth";

type TriggerOn = "clicked" | "opened" | "no_open" | "no_reply";
type DelayUnit = "immediate" | "minutes" | "hours" | "days";
type Step = {
  id: string;
  name?: string;
  trigger: { on: TriggerOn; afterDays?: number };
  delayMinutes?: number;
  action: "auto_send" | "queue";
  subject?: string;
  body?: string;
  channel?: "email" | "call" | "whatsapp" | "linkedin";
  abTest?: { enabled?: boolean; splitPercentB?: number; subjectB?: string; bodyB?: string };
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
const isTimed = (on: TriggerOn) => on === "no_open" || on === "no_reply";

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
  return { id: Math.random().toString(36).slice(2, 9), trigger: { on: "clicked" }, delayMinutes: 0, action: "queue", inheritAssets: true, _delayValue: 1, _delayUnit: "immediate" };
}

export function JourneyEditor({
  campaignId,
  initialEnabled,
  initialSteps,
  isAutoSendCampaign,
}: {
  campaignId: string;
  initialEnabled: boolean;
  initialSteps: Step[];
  isAutoSendCampaign: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [steps, setSteps] = useState<Step[]>(
    initialSteps.map((s) => {
      const d = minutesToUnit(s.delayMinutes);
      // Be robust to partial steps (from MCP, seed, or legacy journeys) that may lack
      // a trigger/action so the editor never crashes on malformed data.
      const on = (s.trigger && (s.trigger as any).on) as TriggerOn | undefined;
      const trigger = on && TRIGGERS.some((t) => t.v === on) ? s.trigger : { on: "clicked" as TriggerOn };
      return { ...s, trigger, action: s.action === "auto_send" ? "auto_send" : "queue", _delayValue: d.value, _delayUnit: d.unit, inheritAssets: s.inheritAssets !== false };
    }),
  );
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [previewing, setPreviewing] = useState<Record<number, boolean>>({});

  const upd = (i: number, p: Partial<Step>) => setSteps((s) => s.map((x, idx) => (idx === i ? { ...x, ...p } : x)));
  const updTrigger = (i: number, p: Partial<Step["trigger"]>) =>
    setSteps((s) => s.map((x, idx) => (idx === i ? { ...x, trigger: { ...x.trigger, ...p } } : x)));
  const del = (i: number) => setSteps((s) => s.filter((_, idx) => idx !== i));

  const clean = steps
    .filter((s) => s.subject?.trim() || s.body?.trim() || s.name?.trim())
    .map((s) => ({
      id: s.id,
      name: s.name,
      trigger: { on: s.trigger.on, ...(isTimed(s.trigger.on) ? { afterDays: s.trigger.afterDays ?? 3 } : {}) },
      delayMinutes: isTimed(s.trigger.on) ? 0 : unitToMinutes(s._delayValue ?? 1, s._delayUnit ?? "immediate"),
      action: s.action,
      subject: s.subject,
      body: s.body,
      channel: s.channel ?? "email",
      abTest: s.channel && s.channel !== "email" ? undefined : s.abTest?.enabled
        ? { enabled: true, splitPercentB: s.abTest.splitPercentB ?? 50, subjectB: s.abTest.subjectB ?? "", bodyB: s.abTest.bodyB ?? "" }
        : undefined,
      inheritAssets: s.inheritAssets !== false,
    }));

  return (
    <form
      action={async (fd) => {
        setPending(true);
        setSaved(false);
        await saveCampaignJourneyAction(fd);
        setPending(false);
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={campaignId} />
      <input type="hidden" name="steps" value={JSON.stringify(clean)} />

      <label className="flex items-center gap-2 text-sm cursor-pointer rounded-lg border border-border bg-muted/20 px-3 py-2.5">
        <input type="checkbox" name="enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="size-4 accent-[hsl(var(--primary))]" />
        <span className="font-medium">تشغيل المتابعات التلقائية لهالحملة</span>
      </label>

      {!isAutoSendCampaign ? (
        <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
          هذي الحملة مو على اختيار «الذكاء الاصطناعي يعتمد ويرسل»، عشان كذا المتابعة ما تطلع من نفسها؛ بتجهز كمسودة تنتظر قرارك. إذا تبغاها تطلع من نفسها، غير اختيار الحملة من تعديل الحملة.
        </p>
      ) : null}

      {steps.length ? (
        <nav aria-label="خريطة المسار" className="overflow-x-auto rounded-xl border border-border/70 bg-muted/20 p-3">
          <ol className="flex min-w-max items-stretch gap-2">
            {steps.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2">
                <div className="w-40 rounded-xl border border-border bg-card p-2.5">
                  <div className="text-[11px] font-bold text-primary">خطوة {i + 1} · {{ email: "بريد", call: "اتصال", whatsapp: "واتساب", linkedin: "LinkedIn" }[s.channel ?? "email"]}{s.abTest?.enabled ? " · A/B" : ""}</div>
                  <div className="mt-0.5 truncate text-xs font-bold">{s.name || s.subject || "خطوة بدون اسم"}</div>
                  <div className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    {TRIGGERS.find((t) => t.v === s.trigger.on)?.label}{isTimed(s.trigger.on) ? ` (${s.trigger.afterDays ?? 3} يوم)` : ""}
                  </div>
                </div>
                {i < steps.length - 1 ? <span aria-hidden className="text-muted-foreground">←</span> : null}
              </li>
            ))}
            <li className="flex items-center"><span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">ردّ واحد = إيقاف عن الشركة كلها</span></li>
          </ol>
        </nav>
      ) : (
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          ما فيه خطوات للحين. أضف خطوة تحت أو طبّق قالباً جاهزاً، وبتظهر خريطة المسار هنا.
        </p>
      )}

      <div className="space-y-3">
        {steps.map((s, i) => {
          const timed = isTimed(s.trigger.on);
          const T = TRIGGERS.find((t) => t.v === s.trigger.on)!;
          return (
            <div key={s.id} className="rounded-xl border border-border p-3.5 space-y-3 bg-gradient-to-b from-muted/30 to-transparent">
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full grad-bg text-white text-xs font-bold shrink-0">{i + 1}</span>
                <Input value={s.name ?? ""} onChange={(e) => upd(i, { name: e.target.value })} placeholder="اسم الخطوة (اختياري)" className="text-xs flex-1" />
                <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${s.action === "auto_send" ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-800 dark:text-amber-300"}`}>
                  {s.action === "auto_send" ? <Zap className="size-3" /> : <FileEdit className="size-3" />}
                  {s.action === "auto_send" ? "آلي" : "مراجعة"}
                </span>
                <Button type="button" variant="ghost" size="icon" onClick={() => del(i)} className="shrink-0 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></Button>
              </div>

              {/* WHEN */}
              <div className="rounded-lg bg-background/60 border border-border/60 p-2.5 space-y-2">
                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1"><T.icon className="size-3.5 text-primary" />متى تطلع هذي الخطوة؟</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Select value={s.trigger.on} onChange={(e) => updTrigger(i, { on: e.target.value as TriggerOn })} className="text-xs">
                    {TRIGGERS.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
                  </Select>
                  {timed ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground shrink-0">بعد</span>
                      <Input type="number" min={0} value={s.trigger.afterDays ?? 3} onChange={(e) => { const n = Number(e.target.value); updTrigger(i, { afterDays: Number.isFinite(n) && n >= 0 ? n : 0 }); }} className="text-xs w-20" />
                      <span className="text-xs text-muted-foreground shrink-0">يوم من آخر إرسال</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Select value={s._delayUnit ?? "immediate"} onChange={(e) => upd(i, { _delayUnit: e.target.value as DelayUnit })} className="text-xs flex-1">
                        <option value="immediate">فوراً</option>
                        <option value="minutes">بعد دقائق</option>
                        <option value="hours">بعد ساعات</option>
                        <option value="days">بعد أيام</option>
                      </Select>
                      {s._delayUnit && s._delayUnit !== "immediate" ? (
                        <Input type="number" min={1} value={s._delayValue ?? 1} onChange={(e) => { const n = Number(e.target.value); upd(i, { _delayValue: Number.isFinite(n) && n >= 1 ? n : 1 }); }} className="text-xs w-20" />
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              {/* WHAT */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                <Input value={s.subject ?? ""} onChange={(e) => upd(i, { subject: e.target.value })} placeholder="موضوع الرسالة" className="text-xs" />
                <Select value={s.action} onChange={(e) => upd(i, { action: e.target.value as any })} className="text-xs sm:w-44">
                  <option value="queue">مسودة للمراجعة</option>
                  <option value="auto_send">إرسال آلي فوري</option>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="text-xs text-muted-foreground space-y-1 block">قناة الخطوة
                  <Select value={s.channel ?? "email"} onChange={(e) => upd(i, { channel: e.target.value as Step["channel"] })} className="text-xs w-full min-h-11">
                    <option value="email">بريد</option>
                    <option value="call">مهمة اتصال — ما نتصل تلقائياً</option>
                    <option value="whatsapp">واتساب — مسودة ومهمة لك</option>
                    <option value="linkedin">مهمة LinkedIn</option>
                  </Select>
                </label>
                {(!s.channel || s.channel === "email") ? (
                  <label className="flex min-h-11 items-center gap-2 text-xs cursor-pointer self-end rounded-lg border border-border px-3">
                    <input type="checkbox" checked={!!s.abTest?.enabled}
                      onChange={(e) => upd(i, { abTest: { ...s.abTest, enabled: e.target.checked, splitPercentB: s.abTest?.splitPercentB ?? 50 } })}
                      className="size-4 accent-[hsl(var(--primary))]" />
                    اختبار A/B على هذي الخطوة — مطفأ افتراضياً
                  </label>
                ) : <p className="text-xs text-muted-foreground self-end leading-relaxed">هذي القناة تنشئ مهمة لك بنص جاهز، ولا ترسل شيئاً من نفسها.</p>}
              </div>
              {s.abTest?.enabled && (!s.channel || s.channel === "email") ? (
                <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-3 space-y-2">
                  <p className="text-xs leading-relaxed">النسخة A هي الموضوع والنص فوق. النسخة B تحت، والتوزيع ثابت لكل شركة. الحكم على الرد أولاً ثم النقر، بعد 30 رسالة لكل نسخة.</p>
                  <div className="flex items-center gap-2 text-xs">
                    <span>نسبة النسخة B</span>
                    <Input type="number" min={5} max={95} value={s.abTest.splitPercentB ?? 50}
                      onChange={(e) => upd(i, { abTest: { ...s.abTest, splitPercentB: Math.max(5, Math.min(95, Number(e.target.value) || 50)) } })}
                      className="text-xs w-20 min-h-11" />
                    <span>%</span>
                  </div>
                  <Input value={s.abTest.subjectB ?? ""} onChange={(e) => upd(i, { abTest: { ...s.abTest, subjectB: e.target.value } })} placeholder="موضوع النسخة B" className="text-xs min-h-11" />
                  <Textarea value={s.abTest.bodyB ?? ""} onChange={(e) => upd(i, { abTest: { ...s.abTest, bodyB: e.target.value } })} rows={3} placeholder="نص النسخة B — اتركه فارغاً لاختبار الموضوع فقط" dir="auto" className="text-xs" />
                </div>
              ) : null}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {looksLikeHtml(s.body ?? "") ? <><Code2 className="size-3" />HTML</> : <><Pencil className="size-3" />نص</>}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewing((p) => ({ ...p, [i]: !p[i] }))}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    {previewing[i] ? <><Pencil className="size-3" />تحرير</> : <><Eye className="size-3" />معاينة</>}
                  </button>
                </div>
                {previewing[i] ? (
                  <div
                    className="min-h-[4.5rem] rounded-lg border border-border bg-background px-3 py-2 text-xs leading-relaxed [&_p]:my-1 [&_a]:text-primary [&_a]:underline"
                    dir="auto"
                    dangerouslySetInnerHTML={{ __html: toSafeEmailHtml(s.body ?? "") || "<span style='color:#999'>لا محتوى</span>" }}
                  />
                ) : (
                  <Textarea value={s.body ?? ""} onChange={(e) => upd(i, { body: e.target.value })} rows={3} placeholder="نص الرسالة — فقرات قصيرة، بلا توقيع (المنصة تضيفه)." dir="auto" className="text-xs" />
                )}
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input type="checkbox" checked={s.inheritAssets !== false} onChange={(e) => upd(i, { inheritAssets: e.target.checked })} className="size-3.5 accent-[hsl(var(--primary))]" />
                أرفِق مرفقات تروح مع كل رسالة (البروشور/الصور) مع هذه الخطوة
              </label>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-dashed border-border p-3 space-y-2">
        <div className="text-xs font-bold">قوالب جاهزة — تطبق كخطوات تقدر تعدلها قبل الحفظ</div>
        <div className="flex flex-wrap gap-2">
          {JOURNEY_TEMPLATES.map((t) => (
            <Button key={t.id} type="button" variant="outline" size="sm" className="min-h-11"
              title={t.description}
              onClick={() => setSteps(t.steps.map((st) => ({ ...st, trigger: { ...st.trigger }, channel: st.channel as Step["channel"], action: "queue" as const, inheritAssets: true, _delayValue: minutesToUnit(st.delayMinutes).value, _delayUnit: minutesToUnit(st.delayMinutes).unit })))}>
              {t.name}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">تطبيق قالب يستبدل الخطوات المعروضة هنا فقط، ولا يحفظ ولا يرسل حتى تضغط «حفظ المسار».</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setSteps((s) => [...s, newStep()])}><Plus className="size-4" />إضافة خطوة</Button>
        <Button type="submit" size="sm" className="min-h-11" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null}حفظ المسار</Button>
        {saved ? <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-300"><Check className="size-3" />تم الحفظ</span> : null}
      </div>
    </form>
  );
}
