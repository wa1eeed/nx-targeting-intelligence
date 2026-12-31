"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Building2, Package, ScrollText, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { saveSettingsAction } from "@/lib/actions/settings";
import { OfferingsEditor } from "./offerings-editor";

function Save() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>{pending ? "جارٍ الحفظ..." : "حفظ الإعدادات"}</Button>;
}

const TABS = [
  { key: "company", label: "الشركة", icon: Building2 },
  { key: "offerings", label: "وش نبيع", icon: Package },
  { key: "policies", label: "السياسات", icon: ScrollText },
  { key: "limits", label: "الحدود", icon: SlidersHorizontal },
] as const;

export function SettingsForm({ settings }: { settings: any }) {
  const [tab, setTab] = useState<string>("company");
  const [saved, setSaved] = useState(false);
  const cp = (settings.companyProfile ?? {}) as Record<string, string>;
  const lim = (settings.operationLimits ?? {}) as Record<string, any>;
  const offerings = Array.isArray(settings.offerings) ? settings.offerings : [];

  return (
    <form
      action={async (fd) => { await saveSettingsAction(fd); setSaved(true); setTimeout(() => setSaved(false), 2500); }}
    >
      <div className="flex items-center gap-1 border-b border-border mb-4 overflow-x-auto no-scrollbar">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap",
                active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" />{t.label}
            </button>
          );
        })}
      </div>

      <Card>
        <CardContent className="pt-5 sm:pt-6 space-y-4">
          {/* Company */}
          <div className={cn(tab === "company" ? "space-y-4" : "hidden")}>
            <Field label="اسم الشركة الرسمي"><Input name="company_legalName" defaultValue={cp.legalName ?? ""} /></Field>
            <Field label="وش تسوي الشركة"><Textarea name="company_about" defaultValue={cp.about ?? ""} rows={3} /></Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="الموقع الإلكتروني"><Input name="company_website" defaultValue={cp.website ?? ""} dir="ltr" placeholder="https://example.com" /></Field>
              <Field label="البريد الأساسي"><Input name="company_email" defaultValue={cp.email ?? ""} dir="ltr" type="email" /></Field>
            </div>
          </div>

          {/* Offerings — what we sell */}
          <div className={cn(tab === "offerings" ? "space-y-3" : "hidden")}>
            <p className="rounded-xl bg-primary/5 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground ring-1 ring-primary/10">
              <b className="text-foreground">خدماتنا ومنتجاتنا اللي نبيعها.</b> يراها Claude ضمن سياق العمل فيبني عليها الاستهداف والرسائل، وتُقترَح تلقائياً عند تحديد
              «المنتج/الخدمة» لأي فرصة. أبقِها محدّثة ومختصرة.
            </p>
            <OfferingsEditor initial={offerings} />
          </div>

          {/* Policies — how Claude should act */}
          <div className={cn(tab === "policies" ? "space-y-4" : "hidden")}>
            <p className="rounded-xl bg-primary/5 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground ring-1 ring-primary/10">
              <b className="text-foreground">سياسات العمل التي يلتزم بها Claude</b> في كل جولة — توجيه نوعي عام. (قواعد صياغة الرسائل مكانها «دليل الرسائل»، والأرقام التشغيلية في «الحدود».)
            </p>
            <Field label="تعليمات عامة" hint="تمشي على كل شغله."><Textarea name="claudeGeneralInstructions" defaultValue={settings.claudeGeneralInstructions} rows={3} dir="auto" /></Field>
            <Field label="كيف نختار العملاء المحتملين" hint="كيف يدور على العملاء المحتملين ويقرر مين يناسبنا."><Textarea name="researchPolicy" defaultValue={settings.researchPolicy} rows={3} dir="auto" /></Field>
            <Field label="كيف نتواصل" hint="متى نرسل وكيف، ووش نتجنب."><Textarea name="marketingPolicy" defaultValue={settings.marketingPolicy} rows={3} dir="auto" /></Field>
            <Field label="المتابعة وقراءة النتائج" hint="كل كم نتابع، وكيف نحكم على النتائج."><Textarea name="followupPolicy" defaultValue={settings.followupPolicy} rows={3} dir="auto" /></Field>
          </div>

          {/* Limits — operational guardrails */}
          <div className={cn(tab === "limits" ? "space-y-4" : "hidden")}>
            <p className="rounded-xl bg-primary/5 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground ring-1 ring-primary/10">
              <b className="text-foreground">حدود تشغيلية.</b> عدد العملاء المحتملين بالجولة وكم ندقق في البحث <b className="text-foreground">تعليمات لـ Claude يقرأها ويلتزم بها، مو حدود برمجية مفروضة</b>.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="كم عميل محتمل في كل جولة" hint="تعليمات لـ Claude (مو مفروض برمجياً). قلّله لتوفير استهلاك اشتراك Max.">
                <Input name="limit_maxCompaniesPerRun" type="number" min={1} max={100} defaultValue={lim.maxCompaniesPerRun ?? 15} />
              </Field>
              <div className="rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground">
                <b className="text-foreground">حد الإرسال اليومي ما ينضبط من هنا.</b> مكانه الواحد:{" "}
                <a href="#scheduling" className="font-bold text-primary hover:underline">الإعدادات ← وقت الإرسال وحدوده</a>
                {" "}— هناك «أقصى رسائل استهداف باليوم من كل الحملات» و«الحد اليومي الافتراضي لأي حملة».
              </div>
            </div>
            <Field label="كم ندقق في البحث" hint="تعليمات لـ Claude (مو مفروض برمجياً). كلما زاد العمق زادت الدقّة والاستهلاك.">
              <Select name="limit_researchDepth" defaultValue={lim.researchDepth ?? "standard"}>
                <option value="light">خفيف (أسرع، أوفر)</option>
                <option value="standard">متوسط</option>
                <option value="deep">عميق (أدقّ، أكثر استهلاكاً)</option>
              </Select>
            </Field>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3 mt-4">
        <Save />
        {saved ? <span className="text-sm text-emerald-500">تم الحفظ.</span> : null}
      </div>
    </form>
  );
}
