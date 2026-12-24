"use client";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { saveCampaignAction } from "@/lib/actions/campaigns";
import { CampaignSchedulingFields } from "./campaign-scheduling-fields";
import { SCHEDULING_DEFAULTS, type SchedulingConfig } from "@/lib/services/scheduling";

function Save() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>{pending ? "جارٍ الحفظ..." : "حفظ الحملة"}</Button>;
}

export function CampaignForm({ campaign, scheduling }: { campaign?: any; scheduling?: SchedulingConfig }) {
  const c = campaign ?? {};
  return (
    <form action={saveCampaignAction} className="space-y-5">
      {c.id ? <input type="hidden" name="id" value={c.id} /> : null}

      <Card>
        <CardHeader><CardTitle>الأساسيات</CardTitle></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Field label="اسم الحملة"><Input name="name" defaultValue={c.name} required /></Field>
          </div>
          <Field label="الهدف التجاري" hint="ماذا نريد تحقيقه من هذه الحملة؟">
            <Textarea name="objective" defaultValue={c.objective} rows={2} />
          </Field>
          <Field label="المنتج أو الخدمة المراد تسويقها">
            <Input name="product" defaultValue={c.product} />
          </Field>
          <Field label="وصف الشركات المستهدفة">
            <Textarea name="targetDescription" defaultValue={c.targetDescription} rows={2} />
          </Field>
          <Field label="السوق الجغرافي"><Input name="geoMarket" defaultValue={c.geoMarket} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>معايير الاستهداف</CardTitle></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <Field label="معايير الاستهداف"><Textarea name="targetingCriteria" defaultValue={c.targetingCriteria} rows={2} /></Field>
          <Field label="مؤشرات الاحتياج"><Textarea name="needSignals" defaultValue={c.needSignals} rows={2} /></Field>
          <Field label="معايير الاستبعاد"><Textarea name="exclusionCriteria" defaultValue={c.exclusionCriteria} rows={2} /></Field>
          <Field label="مصادر البحث المفضلة"><Textarea name="preferredSources" defaultValue={c.preferredSources} rows={2} /></Field>
          <Field label="الحد الأدنى للتأهيل (0-100)" hint="تعليمات لـ Claude يقرأها عند التأهيل، مو حد برمجي مفروض."><Input name="minQualification" type="number" min={0} max={100} defaultValue={c.minQualification ?? 50} /></Field>
          <Field label="عدد الشركات في كل جولة" hint="تعليمات لـ Claude (مو مفروض برمجياً). قلّل الرقم لتقليل استهلاك اشتراك Max.">
            <Input name="companiesPerRun" type="number" min={1} max={100} defaultValue={c.companiesPerRun ?? 10} />
          </Field>
          <div className="md:col-span-2">
            <Field label="تعليمات إضافية"><Textarea name="extraInstructions" defaultValue={c.extraInstructions} rows={2} /></Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>التشغيل والتواصل</CardTitle></CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-4">
          <Field label="وضع التشغيل" hint="بحث فقط | اعتماد يدوي | إرسال تلقائي مقيّد. يتحكم في صلاحية Claude بالإرسال.">
            <Select name="mode" defaultValue={c.mode ?? "ManualApproval"}>
              <option value="ResearchOnly">بحث فقط</option>
              <option value="ManualApproval">اعتماد يدوي</option>
              <option value="RestrictedAutoSend">إرسال تلقائي مقيّد</option>
            </Select>
          </Field>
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

      <div className="flex justify-start gap-2">
        <Save />
      </div>
    </form>
  );
}
