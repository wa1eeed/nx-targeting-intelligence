"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { campaignReadiness, DEFAULT_MIN_QUALIFICATION } from "@/lib/campaign-readiness";
import { CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { saveCampaignAction } from "@/lib/actions/campaigns";
import { CampaignSchedulingFields } from "./campaign-scheduling-fields";
import { SCHEDULING_DEFAULTS, type SchedulingConfig } from "@/lib/services/scheduling";

function SaveButtons({ canActivateNow, isNew }: { canActivateNow: boolean; isNew: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>
        {pending ? "جارٍ الحفظ..." : "حفظ كمسودة"}
      </Button>
      <Button type="submit" name="intent" value="activate" disabled={pending || !canActivateNow}
        title={canActivateNow ? undefined : "أكمل البنود الإلزامية في قائمة الجاهزية أولاً"}>
        {isNew ? "حفظ وتفعيل" : "حفظ وتفعيل الحملة"}
      </Button>
      <Button type="submit" name="intent" value="keep" variant="ghost" disabled={pending}>حفظ دون تغيير الحالة</Button>
      {!canActivateNow ? <span className="text-xs text-amber-700 dark:text-amber-300">التفعيل مقفل حتى تكتمل البنود الإلزامية — الحفظ كمسودة متاح دائماً.</span> : null}
    </div>
  );
}

export function CampaignForm({ campaign, scheduling }: { campaign?: any; scheduling?: SchedulingConfig }) {
  const c = campaign ?? {};
  const [fields, setFields] = useState({
    name: c.name ?? "", objective: c.objective ?? "", product: c.product ?? "",
    targetDescription: c.targetDescription ?? "", geoMarket: c.geoMarket ?? "",
    targetingCriteria: c.targetingCriteria ?? "", exclusionCriteria: c.exclusionCriteria ?? "",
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

      <Card>
        <CardHeader><CardTitle>الأساسيات</CardTitle></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Field label="اسم الحملة"><Input name="name" {...bind("name")} required /></Field>
          </div>
          <Field label="الهدف التجاري" hint="ماذا نريد تحقيقه من هذه الحملة؟">
            <Textarea name="objective" {...bind("objective")} rows={2} />
          </Field>
          <Field label="المنتج أو الخدمة المراد تسويقها">
            <Input name="product" {...bind("product")} />
          </Field>
          <Field label="وصف الشركات المستهدفة">
            <Textarea name="targetDescription" {...bind("targetDescription")} rows={2} />
          </Field>
          <Field label="السوق الجغرافي"><Input name="geoMarket" {...bind("geoMarket")} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>معايير الاستهداف</CardTitle></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <Field label="معايير الاستهداف"><Textarea name="targetingCriteria" {...bind("targetingCriteria")} rows={2} /></Field>
          <Field label="مؤشرات الاحتياج"><Textarea name="needSignals" defaultValue={c.needSignals} rows={2} /></Field>
          <Field label="معايير الاستبعاد"><Textarea name="exclusionCriteria" {...bind("exclusionCriteria")} rows={2} /></Field>
          <Field label="مصادر البحث المفضلة"><Textarea name="preferredSources" defaultValue={c.preferredSources} rows={2} /></Field>
          <Field label="الحد الأدنى للتأهيل (0-100)" hint="تعليمات لـ Claude يقرأها عند التأهيل، مو حد برمجي مفروض."><Input name="minQualification" type="number" min={0} max={100} defaultValue={c.minQualification ?? DEFAULT_MIN_QUALIFICATION} /></Field>
          <Field label="شركات البحث في كل جولة تشغيل (companiesPerRun)" hint="كم شركة يبحثها Claude ويؤهّلها في تشغيل واحد — تعليمات بحث (مو مفروضة برمجياً)، وليست حد إرسال: لا تقيّد عدد الرسائل باليوم. حد الرسائل اليومي في «إعدادات جدولة الإرسال» تحت. قلّل الرقم لتقليل استهلاك اشتراك Max.">
            <Input name="companiesPerRun" type="number" min={1} max={100} defaultValue={c.companiesPerRun ?? 10} />
          </Field>
          <div className="md:col-span-2">
            <Field label="نهج صياغة رسائل هذه الحملة (تعليمات للوكيل)" hint="يقرأها أي وكيل ذكاء اصطناعي عبر MCP مع دليل الصياغة العام قبل كتابة أي رسالة، ولها الأولوية عند التعارض. النهج المعتمد افتراضياً: وضع العميل الفعلي الموثق وكلفة مشكلته بأسلوب لبق، عربي كامل ثم إنجليزي كامل، صورة تناسب نشاطه، رابط تتبع UTM، بلا سعر. اكتب هنا ما يخص هذه الحملة فقط: العرض، ممنوعات، زاوية الرسالة، صورة النشاط. الدليل العام يعدل من الإعدادات.">
              <Textarea name="extraInstructions" defaultValue={c.extraInstructions} rows={4} placeholder="مثال: سوق Business Hub لشركات مقاول مهما كان نشاطها. ابدأ بوضع كل شركة الفعلي من موقعها أو سجل مقاول، صورة حسب نشاطها، رابط utm_campaign لهذه الحملة، لا سعر في الرسالة الأولى." />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>التشغيل والتواصل</CardTitle></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Field label="من يعتمد الإرسال في هذه الحملة؟" hint="هذا إعداد الحملة نفسها — تختاره عند إنشائها وتقدر تغيّره أي وقت من تعديل الحملة.">
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="من يعتمد الإرسال">
                {[
                  { value: "ManualApproval", title: "اعتمادك قبل الإرسال", desc: "كل مسودة تنتظرك في تاب «١ · يحتاج اعتمادك». بعد اعتمادك ترسل آلياً في نافذة الإرسال وضمن الحد اليومي." },
                  { value: "RestrictedAutoSend", title: "إرسال آلي مقيّد", desc: "لا اعتماد لكل رسالة: خطوات المتابعة الآلية ترسل وحدها، مقيدة بالنافذة والحد اليومي والتهدئة وقائمة المنع. المسودات الأولى تبقى بانتظار اعتمادك ما لم تعتمدها أنت أو Claude عبر MCP." },
                  { value: "ResearchOnly", title: "بحث فقط", desc: "اكتشاف شركات وتأهيل فرص فقط — لا مسودات ولا إرسال." },
                ].map((o) => (
                  <label key={o.value} className={`cursor-pointer rounded-xl border p-3 text-sm leading-relaxed transition-colors ${mode === o.value ? "border-primary bg-primary/[0.06]" : "border-border hover:border-primary/40"}`}>
                    <span className="flex items-center gap-2 font-bold">
                      <input type="radio" name="mode" value={o.value} checked={mode === o.value} onChange={() => setMode(o.value)} className="size-4" />
                      {o.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">{o.desc}</span>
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
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="followupEnabled" defaultChecked={c.followupEnabled ?? true} className="size-4" />
            تفعيل المتابعة <span className="text-xs text-muted-foreground">(مفروض فعلياً: إطفاؤه يوقف خطوات المسار الآلي)</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="sendingPaused" defaultChecked={c.sendingPaused ?? false} className="size-4" />
            إيقاف الإرسال مؤقتاً
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>جاهزية التفعيل</CardTitle></CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-2" aria-live="polite">
            {readiness.map((i) => (
              <li key={i.key} className="flex min-h-11 items-center gap-2 text-sm">
                {i.done
                  ? <CheckCircle2 className="size-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                  : <Circle className={`size-4 shrink-0 ${i.required ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground"}`} />}
                <span className={i.done ? "" : "text-muted-foreground"}>{i.label}{i.required ? " (إلزامي للتفعيل)" : " (يُفضّل)"}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <SaveButtons canActivateNow={canActivateNow} isNew={!c.id} />
    </form>
  );
}
