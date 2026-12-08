"use client";
import { useState } from "react";
import { Plus, Trash2, Check, Loader2, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { saveCampaignJourneyAction } from "@/lib/actions/campaigns";

type TriggerOn = "clicked" | "opened" | "no_open" | "no_reply";
type Step = {
  id: string;
  name?: string;
  trigger: { on: TriggerOn; afterDays?: number };
  action: "auto_send" | "queue";
  subject?: string;
  body?: string;
  inheritAssets?: boolean;
};

const TRIGGERS: { v: TriggerOn; label: string; timed: boolean }[] = [
  { v: "clicked", label: "عند النقر على رابط", timed: false },
  { v: "opened", label: "عند فتح الرسالة", timed: false },
  { v: "no_open", label: "إذا لم تُفتح بعد N أيام", timed: true },
  { v: "no_reply", label: "إذا لم يُرد بعد N أيام", timed: true },
];
const isTimed = (on: TriggerOn) => on === "no_open" || on === "no_reply";

function newStep(): Step {
  return { id: Math.random().toString(36).slice(2, 9), trigger: { on: "clicked" }, action: "queue", inheritAssets: true };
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
  const [steps, setSteps] = useState<Step[]>(initialSteps);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  const upd = (i: number, p: Partial<Step>) => setSteps((s) => s.map((x, idx) => (idx === i ? { ...x, ...p } : x)));
  const updTrigger = (i: number, p: Partial<Step["trigger"]>) =>
    setSteps((s) => s.map((x, idx) => (idx === i ? { ...x, trigger: { ...x.trigger, ...p } } : x)));
  const del = (i: number) => setSteps((s) => s.filter((_, idx) => idx !== i));
  const clean = steps
    .filter((s) => s.subject?.trim() || s.body?.trim() || s.name?.trim())
    .map((s) => ({ ...s, trigger: { on: s.trigger.on, ...(isTimed(s.trigger.on) ? { afterDays: s.trigger.afterDays ?? 3 } : {}) } }));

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

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" name="enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="size-4 accent-[hsl(var(--primary))]" />
        تفعيل مسار التسويق لهذه الحملة
      </label>

      {!isAutoSendCampaign ? (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-relaxed">
          هذه الحملة ليست في وضع «الإرسال التلقائي المقيّد»، لذا خطوات «إرسال آلي» ستُوضع كمسودّة/مهمة للمراجعة بدل الإرسال الفوري. غيّر وضع الحملة إلى RestrictedAutoSend للإرسال الآلي الفعلي.
        </p>
      ) : null}

      <div className="space-y-3">
        {steps.map((s, i) => (
          <div key={s.id} className="rounded-lg border border-border p-3 space-y-2.5 bg-muted/20">
            <div className="flex items-center gap-2">
              <GripVertical className="size-4 text-muted-foreground/50 shrink-0" />
              <span className="text-xs font-medium text-muted-foreground">خطوة {i + 1}</span>
              <Input value={s.name ?? ""} onChange={(e) => upd(i, { name: e.target.value })} placeholder="اسم الخطوة (اختياري)" className="h-8 text-xs flex-1" />
              <Button type="button" variant="ghost" size="icon" onClick={() => del(i)} className="shrink-0 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-muted-foreground">المحفّز</label>
                <Select value={s.trigger.on} onChange={(e) => updTrigger(i, { on: e.target.value as TriggerOn })} className="h-9 text-xs">
                  {TRIGGERS.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
                </Select>
              </div>
              {isTimed(s.trigger.on) ? (
                <div>
                  <label className="text-[11px] text-muted-foreground">بعد كم يوم</label>
                  <Input type="number" min={1} value={s.trigger.afterDays ?? 3} onChange={(e) => updTrigger(i, { afterDays: Number(e.target.value) || 3 })} className="h-9 text-xs" />
                </div>
              ) : <div />}
              <div>
                <label className="text-[11px] text-muted-foreground">الإجراء</label>
                <Select value={s.action} onChange={(e) => upd(i, { action: e.target.value as any })} className="h-9 text-xs">
                  <option value="queue">مسودة/مهمة للمراجعة</option>
                  <option value="auto_send">إرسال آلي فوري</option>
                </Select>
              </div>
            </div>
            <Input value={s.subject ?? ""} onChange={(e) => upd(i, { subject: e.target.value })} placeholder="موضوع الرسالة" className="h-9 text-xs" />
            <Textarea value={s.body ?? ""} onChange={(e) => upd(i, { body: e.target.value })} rows={3} placeholder="نص الرسالة — فقرات قصيرة، بلا توقيع (المنصة تضيفه)." dir="auto" className="text-xs" />
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer">
              <input type="checkbox" checked={s.inheritAssets !== false} onChange={(e) => upd(i, { inheritAssets: e.target.checked })} className="size-3.5 accent-[hsl(var(--primary))]" />
              أرفِق مرفقات الحملة الافتراضية مع هذه الخطوة
            </label>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setSteps((s) => [...s, newStep()])}><Plus className="size-4" />إضافة خطوة</Button>
        <Button type="submit" size="sm" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null}حفظ المسار</Button>
        {saved ? <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400"><Check className="size-3" />تم الحفظ</span> : null}
      </div>
    </form>
  );
}
