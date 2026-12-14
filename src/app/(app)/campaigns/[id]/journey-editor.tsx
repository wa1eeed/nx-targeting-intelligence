"use client";
import { useState } from "react";
import { Plus, Trash2, Check, Loader2, MousePointerClick, Eye, MailX, Clock, Zap, FileEdit, Pencil, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { saveCampaignJourneyAction } from "@/lib/actions/campaigns";
import { looksLikeHtml, toSafeEmailHtml } from "@/lib/sanitize-html";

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
        <span className="font-medium">تفعيل مسار التسويق الآلي لهذه الحملة</span>
      </label>

      {!isAutoSendCampaign ? (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-relaxed">
          هذه الحملة ليست في وضع «الإرسال التلقائي المقيّد»، لذا خطوات «إرسال آلي» ستُوضع كمسودّة/مهمة للمراجعة بدل الإرسال الفوري. غيّر وضع الحملة إلى RestrictedAutoSend للإرسال الآلي الفعلي.
        </p>
      ) : null}

      <div className="space-y-3">
        {steps.map((s, i) => {
          const timed = isTimed(s.trigger.on);
          const T = TRIGGERS.find((t) => t.v === s.trigger.on)!;
          return (
            <div key={s.id} className="rounded-xl border border-border p-3.5 space-y-3 bg-gradient-to-b from-muted/30 to-transparent">
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full grad-bg text-white text-xs font-bold shrink-0">{i + 1}</span>
                <Input value={s.name ?? ""} onChange={(e) => upd(i, { name: e.target.value })} placeholder="اسم الخطوة (اختياري)" className="h-8 text-xs flex-1" />
                <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${s.action === "auto_send" ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>
                  {s.action === "auto_send" ? <Zap className="size-3" /> : <FileEdit className="size-3" />}
                  {s.action === "auto_send" ? "آلي" : "مراجعة"}
                </span>
                <Button type="button" variant="ghost" size="icon" onClick={() => del(i)} className="shrink-0 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></Button>
              </div>

              {/* WHEN */}
              <div className="rounded-lg bg-background/60 border border-border/60 p-2.5 space-y-2">
                <div className="text-[11px] font-medium text-muted-foreground flex items-center gap-1"><T.icon className="size-3.5 text-primary" />متى تُرسَل هذه الخطوة؟</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Select value={s.trigger.on} onChange={(e) => updTrigger(i, { on: e.target.value as TriggerOn })} className="h-9 text-xs">
                    {TRIGGERS.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
                  </Select>
                  {timed ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground shrink-0">بعد</span>
                      <Input type="number" min={0} value={s.trigger.afterDays ?? 3} onChange={(e) => { const n = Number(e.target.value); updTrigger(i, { afterDays: Number.isFinite(n) && n >= 0 ? n : 0 }); }} className="h-9 text-xs w-20" />
                      <span className="text-[11px] text-muted-foreground shrink-0">يوم من آخر إرسال</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Select value={s._delayUnit ?? "immediate"} onChange={(e) => upd(i, { _delayUnit: e.target.value as DelayUnit })} className="h-9 text-xs flex-1">
                        <option value="immediate">فوراً</option>
                        <option value="minutes">بعد دقائق</option>
                        <option value="hours">بعد ساعات</option>
                        <option value="days">بعد أيام</option>
                      </Select>
                      {s._delayUnit && s._delayUnit !== "immediate" ? (
                        <Input type="number" min={1} value={s._delayValue ?? 1} onChange={(e) => { const n = Number(e.target.value); upd(i, { _delayValue: Number.isFinite(n) && n >= 1 ? n : 1 }); }} className="h-9 text-xs w-20" />
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              {/* WHAT */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                <Input value={s.subject ?? ""} onChange={(e) => upd(i, { subject: e.target.value })} placeholder="موضوع الرسالة" className="h-9 text-xs" />
                <Select value={s.action} onChange={(e) => upd(i, { action: e.target.value as any })} className="h-9 text-xs sm:w-44">
                  <option value="queue">مسودة للمراجعة</option>
                  <option value="auto_send">إرسال آلي فوري</option>
                </Select>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                    {looksLikeHtml(s.body ?? "") ? <><Code2 className="size-3" />HTML</> : <><Pencil className="size-3" />نص</>}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewing((p) => ({ ...p, [i]: !p[i] }))}
                    className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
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
              <label className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer">
                <input type="checkbox" checked={s.inheritAssets !== false} onChange={(e) => upd(i, { inheritAssets: e.target.checked })} className="size-3.5 accent-[hsl(var(--primary))]" />
                أرفِق مرفقات الحملة الافتراضية (البروشور/الصور) مع هذه الخطوة
              </label>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setSteps((s) => [...s, newStep()])}><Plus className="size-4" />إضافة خطوة</Button>
        <Button type="submit" size="sm" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null}حفظ المسار</Button>
        {saved ? <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400"><Check className="size-3" />تم الحفظ</span> : null}
      </div>
    </form>
  );
}
