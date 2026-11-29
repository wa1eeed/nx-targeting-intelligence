"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Textarea, Field } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { saveSettingsAction } from "@/lib/actions/settings";

function pretty(v: unknown) {
  try {
    return JSON.stringify(v ?? (Array.isArray(v) ? [] : {}), null, 2);
  } catch {
    return "";
  }
}

function Save() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>{pending ? "جارٍ الحفظ..." : "حفظ الإعدادات"}</Button>;
}

export function SettingsForm({ settings }: { settings: any }) {
  const [saved, setSaved] = useState(false);
  return (
    <form
      action={async (fd) => {
        await saveSettingsAction(fd);
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }}
      className="space-y-5"
    >
      <Card>
        <CardHeader><CardTitle>تعليمات وسياسات Claude</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Field label="التعليمات العامة"><Textarea name="claudeGeneralInstructions" defaultValue={settings.claudeGeneralInstructions} rows={3} /></Field>
          <Field label="سياسة البحث والاستهداف"><Textarea name="researchPolicy" defaultValue={settings.researchPolicy} rows={3} /></Field>
          <Field label="سياسة التسويق والتواصل"><Textarea name="marketingPolicy" defaultValue={settings.marketingPolicy} rows={3} /></Field>
          <Field label="سياسة المتابعة وتحليل الأداء"><Textarea name="followupPolicy" defaultValue={settings.followupPolicy} rows={3} /></Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>المعرفة التجارية (JSON)</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Field label="معلومات NX Solutions" hint="حقول حرة مثل الاسم والنبذة والموقع والبريد.">
            <Textarea name="companyProfile" defaultValue={pretty(settings.companyProfile)} rows={5} className="font-mono text-xs" dir="ltr" />
          </Field>
          <Field label="المنتجات والخدمات" hint="مصفوفة من العناصر: name, summary, idealFor.">
            <Textarea name="products" defaultValue={pretty(settings.products)} rows={5} className="font-mono text-xs" dir="ltr" />
          </Field>
          <Field label="الأسعار والمزايا المعتمدة">
            <Textarea name="pricing" defaultValue={pretty(settings.pricing)} rows={4} className="font-mono text-xs" dir="ltr" />
          </Field>
          <Field label="العملاء المثاليون لكل منتج">
            <Textarea name="idealCustomers" defaultValue={pretty(settings.idealCustomers)} rows={4} className="font-mono text-xs" dir="ltr" />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>حدود العمليات</CardTitle></CardHeader>
        <CardContent>
          <Field label="الحدود" hint="maxCompaniesPerRun و maxEmailsPerDay و researchDepth. قلّل الأرقام لتقليل استهلاك اشتراك Max.">
            <Textarea name="operationLimits" defaultValue={pretty(settings.operationLimits)} rows={4} className="font-mono text-xs" dir="ltr" />
          </Field>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Save />
        {saved ? <span className="text-sm text-emerald-500">تم الحفظ.</span> : null}
      </div>
    </form>
  );
}
