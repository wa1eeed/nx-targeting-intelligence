"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { saveSettingsAction } from "@/lib/actions/settings";
import { OfferingsEditor } from "./offerings-editor";

function Save() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>{pending ? "جارٍ الحفظ..." : "حفظ الإعدادات"}</Button>;
}

export function SettingsForm({ settings }: { settings: any }) {
  const [saved, setSaved] = useState(false);
  const cp = (settings.companyProfile ?? {}) as Record<string, string>;
  const lim = (settings.operationLimits ?? {}) as Record<string, any>;
  const offerings = Array.isArray(settings.offerings) ? settings.offerings : [];

  return (
    <form
      action={async (fd) => { await saveSettingsAction(fd); setSaved(true); setTimeout(() => setSaved(false), 2500); }}
    >
      <Card>
        <CardContent className="pt-5 sm:pt-6 space-y-4">
          {/* Company */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold">معلومات شركتنا</h3>
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">هوية شركتك اللي تظهر للذكاء الاصطناعي قبل الاستهداف وكتابة الرسائل. الاسم الرسمي من هنا، مو مكتوب داخل نصوص المنصة.</p>
            </div>
            <Field label="اسم الشركة الرسمي"><Input name="company_legalName" defaultValue={cp.legalName ?? ""} /></Field>
            <Field label="وش تسوي الشركة"><Textarea name="company_about" defaultValue={cp.about ?? ""} rows={3} /></Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="الموقع الإلكتروني"><Input name="company_website" defaultValue={cp.website ?? ""} dir="ltr" placeholder="https://example.com" /></Field>
              <Field label="البريد الأساسي"><Input name="company_email" defaultValue={cp.email ?? ""} dir="ltr" type="email" /></Field>
            </div>
          </div>

          {/* Offerings — OPTIONAL catalog (owner 2026-12-31): a campaign
              for one service defines it in the campaign itself. */}
          <details className="group space-y-3 border-t border-border pt-5" open={offerings.length > 0}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-bold">
              خدماتنا ومنتجاتنا
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">اختياري</span>
              {offerings.length > 0 && <span className="text-xs font-semibold text-muted-foreground">{offerings.length} في الكتالوج</span>}
            </summary>
            <p className="rounded-xl bg-primary/5 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground ring-1 ring-primary/10">
              <b className="text-foreground">اختياري:</b> إذا عندك أكثر من خدمة، الذكاء يختار المناسبة لكل عميل محتمل.
              إذا حملتك لخدمة وحدة، حددها في الحملة نفسها وما تحتاج تعبي هنا.
            </p>
            <OfferingsEditor initial={offerings} />
          </details>

          {/* Policies — how the AI should act, ordered structured fields */}
          <div className="space-y-4 border-t border-border pt-5">
            <div>
              <h3 className="text-sm font-bold">كيف نشتغل</h3>
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                تعليمات مرتبة يلتزم بها الذكاء الاصطناعي في كل جولة. قواعد صياغة الرسائل مكانها «دليل الرسائل»، وحدود الإرسال في «وقت الإرسال وحدوده» — ما تنكتب هنا مرة ثانية.
              </p>
            </div>
            <Field label="1. تعليمات عامة" hint="قواعد تمشي على كل شغله. مثال: ركز على العملاء المحتملين اللي عندهم أكثر من فرع.">
              <Textarea name="claudeGeneralInstructions" defaultValue={settings.claudeGeneralInstructions} rows={2} dir="auto" placeholder="مثال: ركز على العملاء المحتملين اللي عندهم أكثر من فرع" />
            </Field>
            <Field label="2. كيف نختار العميل المحتمل" hint="العلامات اللي تدل إنه يحتاجك. مثال: نشاط واضح وبريد رسمي منشور.">
              <Textarea name="researchPolicy" defaultValue={settings.researchPolicy} rows={2} dir="auto" placeholder="مثال: نشاط واضح وبريد رسمي منشور، ونتجنب المنشآت الصغيرة بلا نشاط" />
            </Field>
            <Field label="3. وش الممنوع" hint="أشياء ما يسويها أبداً. مثال: لا يذكر سعر إلا إذا كتبناه، ولا يراسل منافسينا.">
              <Textarea name="marketingPolicy" defaultValue={settings.marketingPolicy} rows={2} dir="auto" placeholder="مثال: لا يذكر سعر إلا إذا كتبناه في الخدمة، ولا يدعي معلومة ما ثبتت" />
            </Field>
            <Field label="4. نبرة الكلام" hint="كيف يتكلم مع العميل المحتمل. مثال: سعودي بسيط ومباشر، بدون رسمية زايدة.">
              <Textarea name="followupPolicy" defaultValue={settings.followupPolicy} rows={2} dir="auto" placeholder="مثال: سعودي بسيط ومباشر، ومتابعة خفيفة بدون إلحاح" />
            </Field>
          </div>

          {/* Limits — operational guardrails */}
          <div className="space-y-4 border-t border-border pt-5">
            <h3 className="text-sm font-bold">حجم كل جولة بحث</h3>
            <p className="rounded-xl bg-primary/5 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground ring-1 ring-primary/10">
              <b className="text-foreground">حدود تشغيلية.</b> عدد العملاء المحتملين بالجولة وكم ندقق في البحث <b className="text-foreground">تعليمات للذكاء الاصطناعي يقرأها ويلتزم بها، مو حدود برمجية مفروضة</b>.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="كم عميل محتمل في كل جولة" hint="تعليمات للذكاء الاصطناعي (مو مفروض برمجياً). قلله إذا تبي جولات أخف وأسرع.">
                <Input name="limit_maxCompaniesPerRun" type="number" min={1} max={100} defaultValue={lim.maxCompaniesPerRun ?? 15} />
              </Field>
              <div className="rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground">
                <b className="text-foreground">حد الإرسال اليومي ما ينضبط من هنا.</b> مكانه الواحد:{" "}
                <a href="#scheduling" className="font-bold text-primary hover:underline">الإعدادات ← وقت الإرسال وحدوده</a>
                {" "}— هناك «أقصى رسائل استهداف باليوم من كل الحملات» و«الحد اليومي الافتراضي لأي حملة».
              </div>
            </div>
            <Field label="كم ندقق في البحث" hint="تعليمات للذكاء الاصطناعي (مو مفروض برمجياً). كلما زاد العمق زادت الدقة والوقت.">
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
