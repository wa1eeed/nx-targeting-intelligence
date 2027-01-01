"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { campaignReadiness, DEFAULT_MIN_QUALIFICATION } from "@/lib/campaign-readiness";
import { CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { saveCampaignAction } from "@/lib/actions/campaigns";
import { CampaignSchedulingFields } from "./campaign-scheduling-fields";
import { SCHEDULING_DEFAULTS, type SchedulingConfig } from "@/lib/services/scheduling";
import { CAMPAIGN_MODE_COPY, CAMPAIGN_MODE_QUESTION } from "@/lib/campaign-mode-copy";

function SaveButtons({ canActivateNow, isNew }: { canActivateNow: boolean; isNew: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 rounded-[22px] border border-border bg-card p-3 shadow-md md:bottom-4">
      <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>
        {pending ? "جارٍ الحفظ..." : "حفظ كمسودة"}
      </Button>
      <Button type="submit" name="intent" value="activate" disabled={pending || !canActivateNow}
        title={canActivateNow ? undefined : "كمل المطلوب في قائمة الجاهزية أول"}>
        {isNew ? "حفظ وتفعيل" : "حفظ وتفعيل الحملة"}
      </Button>
      {!isNew ? <Button type="submit" name="intent" value="keep" variant="ghost" disabled={pending}>حفظ دون تغيير الحالة</Button> : null}
      {!canActivateNow ? <span className="text-[13px] font-medium text-amber-800 dark:text-amber-300">ما تقدر تفعّل قبل ما تكمل المطلوب، بس تقدر تحفظها مسودة أي وقت.</span> : null}
    </div>
  );
}

export function CampaignForm({ campaign, scheduling }: { campaign?: any; scheduling?: SchedulingConfig }) {
  const c = campaign ?? {};
  const [fields, setFields] = useState({
    name: c.name ?? "", objective: c.objective ?? "", product: c.product ?? "",
    targetDescription: c.targetDescription ?? "", geoMarket: c.geoMarket ?? "",
    targetingCriteria: c.targetingCriteria ?? "", exclusionCriteria: c.exclusionCriteria ?? "", extraInstructions: c.extraInstructions ?? "",
  });
  const [mode, setMode] = useState<string>(c.mode ?? "ManualApproval");
  const readiness = campaignReadiness(fields);
  const canActivateNow = readiness.every((i) => !i.required || i.done);
  const bind = (k: keyof typeof fields) => ({
    value: fields[k],
    onChange: (e: any) => setFields((f) => ({ ...f, [k]: e.target.value })),
  });
  return (
    <form action={saveCampaignAction} className="space-y-5">
      {c.id ? <input type="hidden" name="id" value={c.id} /> : null}

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>الأساسيات</CardTitle><CardDescription>وش تبيع، ولمن، ووين.</CardDescription></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Field label="اسم الحملة"><Input name="name" {...bind("name")} required /></Field>
          </div>
          <Field label="الهدف التجاري" hint="وش تبغى تحقق من هالحملة؟">
            <Textarea name="objective" {...bind("objective")} rows={2} />
          </Field>
          <Field label="المنتج أو الخدمة المراد تسويقها">
            <Input name="product" {...bind("product")} />
          </Field>
          <Field label="وصف العملاء المحتملين المستهدفين">
            <Textarea name="targetDescription" {...bind("targetDescription")} rows={2} />
          </Field>
          <Field label="السوق الجغرافي"><Input name="geoMarket" {...bind("geoMarket")} /></Field>
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>معايير الاستهداف</CardTitle><CardDescription>كيف يختار الذكاء الاصطناعي العملاء المحتملين، ووش يستبعد.</CardDescription></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <Field label="معايير الاستهداف"><Textarea name="targetingCriteria" {...bind("targetingCriteria")} rows={2} /></Field>
          <Field label="مؤشرات الاحتياج"><Textarea name="needSignals" defaultValue={c.needSignals} rows={2} /></Field>
          <Field label="معايير الاستبعاد"><Textarea name="exclusionCriteria" {...bind("exclusionCriteria")} rows={2} /></Field>
          <Field label="مصادر البحث المفضلة"><Textarea name="preferredSources" defaultValue={c.preferredSources} rows={2} /></Field>
          <Field label="الحد الأدنى للتأهيل (0-100)" hint="الذكاء الاصطناعي يقرأ الرقم وهو يقيّم العملاء المحتملين، والنظام ما يفرضه عليه."><Input name="minQualification" type="number" min={0} max={100} defaultValue={c.minQualification ?? DEFAULT_MIN_QUALIFICATION} /></Field>
          <Field label="عدد العملاء المحتملين في كل جولة تشغيل" hint="كم عميل محتمل يُبحث ويؤهّل في التشغيل الواحد. ليست حد إرسال؛ حد الرسائل اليومي في جدولة الإرسال تحت.">
            <Input name="companiesPerRun" type="number" min={1} max={100} defaultValue={c.companiesPerRun ?? 10} />
          </Field>
          <div className="md:col-span-2">
            <Field label="نهج صياغة رسائل هذه الحملة" hint="اكتب ما يخص هذي الحملة بس: العرض، الممنوعات، زاوية الرسالة، صورة النشاط. القواعد العامة من الإعدادات: قواعد الرسائل والإرسال.">
              <Textarea name="extraInstructions" {...bind("extraInstructions")} rows={4} placeholder="مثال: سوق Business Hub لشركات مقاول مهما كان نشاطها. ابدأ بوضع كل شركة الفعلي من موقعها أو سجل مقاول، صورة حسب نشاطها، رابط utm_campaign لهذه الحملة، لا سعر في الرسالة الأولى." />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>التشغيل والتواصل</CardTitle><CardDescription>من يعتمد الرسائل، وحدود الإرسال ومواعيده.</CardDescription></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Field label={CAMPAIGN_MODE_QUESTION} hint="اختر طريقة وحدة لهذي الحملة. تقدر تغيرها بعدين من تعديل الحملة.">
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={CAMPAIGN_MODE_QUESTION}>
                {[
                  { value: "ManualApproval", ...CAMPAIGN_MODE_COPY.ManualApproval },
                  { value: "RestrictedAutoSend", ...CAMPAIGN_MODE_COPY.RestrictedAutoSend },
                  { value: "ResearchOnly", ...CAMPAIGN_MODE_COPY.ResearchOnly },
                ].map((o) => (
                  <label key={o.value} className={`cursor-pointer rounded-[10px] border p-3.5 text-sm leading-relaxed transition-colors ${mode === o.value ? "border-primary bg-accent/60 ring-1 ring-primary/30" : "border-border hover:border-primary/40"}`}>
                    <span className="flex items-center gap-2 font-bold">
                      <input type="radio" name="mode" value={o.value} checked={mode === o.value} onChange={() => setMode(o.value)} className="size-4" />
                      {o.title}
                    </span>
                    <span className="mt-1 block text-[13px] leading-relaxed text-muted-foreground">{o.desc}</span>
                  </label>
                ))}
              </div>
            </Field>
          </div>
          <Field label="الأولوية">
            <Select name="priority" defaultValue={c.priority ?? "Medium"}>
              <option value="Low">منخفضة</option>
              <option value="Medium">متوسطة</option>
              <option value="High">عالية</option>
              <option value="Urgent">عاجلة</option>
            </Select>
          </Field>
          <Field label="حالة التفعيل">
            <Select name="status" defaultValue={c.status ?? "Draft"}>
              <option value="Draft">مسودة</option>
              <option value="Active">نشطة</option>
              <option value="Paused">متوقفة</option>
              <option value="Archived">مؤرشفة</option>
            </Select>
          </Field>
          <div className="md:col-span-2">
            <CampaignSchedulingFields scheduling={scheduling ?? SCHEDULING_DEFAULTS} overridesRaw={c.schedulingOverrides} />
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="followupEnabled" defaultChecked={c.followupEnabled ?? true} className="size-5 accent-[hsl(var(--primary))]" />
            تفعيل المتابعة <span className="text-xs text-muted-foreground">(مفروض فعلياً: إطفاؤه يوقف خطوات المسار الآلي)</span>
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="sendingPaused" defaultChecked={c.sendingPaused ?? false} className="size-5 accent-[hsl(var(--primary))]" />
            إيقاف الإرسال مؤقتاً
          </label>
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>قبل التفعيل</CardTitle><CardDescription>لازم تكتمل العناصر الموسومة «لازم» قبل التفعيل.</CardDescription></CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-2" aria-live="polite">
            {readiness.map((i) => (
              <li key={i.key} className="flex min-h-11 items-center gap-2 text-sm">
                {i.done
                  ? <CheckCircle2 className="size-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                  : <Circle className={`size-4 shrink-0 ${i.required ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground"}`} />}
                <span className={i.done ? "" : "text-muted-foreground"}>{i.label}{i.required ? " (لازم)" : " (يفضل)"}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <SaveButtons canActivateNow={canActivateNow} isNew={!c.id} />
    </form>
  );
}
