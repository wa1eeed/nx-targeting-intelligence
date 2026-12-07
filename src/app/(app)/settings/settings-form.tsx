"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Building2, Package, ScrollText, SlidersHorizontal, Mails } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { saveSettingsAction } from "@/lib/actions/settings";
import { OfferingsEditor } from "./offerings-editor";
import { TemplatesEditor } from "./templates-editor";

function Save() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>{pending ? "جارٍ الحفظ..." : "حفظ الإعدادات"}</Button>;
}

const TABS = [
  { key: "company", label: "الشركة", icon: Building2 },
  { key: "offerings", label: "العروض", icon: Package },
  { key: "templates", label: "القوالب", icon: Mails },
  { key: "policies", label: "السياسات", icon: ScrollText },
  { key: "limits", label: "الحدود", icon: SlidersHorizontal },
] as const;

export function SettingsForm({ settings }: { settings: any }) {
  const [tab, setTab] = useState<string>("company");
  const [saved, setSaved] = useState(false);
  const cp = (settings.companyProfile ?? {}) as Record<string, string>;
  const lim = (settings.operationLimits ?? {}) as Record<string, any>;
  const offerings = Array.isArray(settings.offerings) ? settings.offerings : [];
  const templates = Array.isArray(settings.emailTemplates) ? settings.emailTemplates : [];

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
        <CardContent className="pt-5 space-y-4">
          {/* Company */}
          <div className={cn(tab === "company" ? "space-y-4" : "hidden")}>
            <Field label="الاسم القانوني"><Input name="company_legalName" defaultValue={cp.legalName ?? ""} /></Field>
            <Field label="نبذة عن الشركة"><Textarea name="company_about" defaultValue={cp.about ?? ""} rows={3} /></Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="الموقع الإلكتروني"><Input name="company_website" defaultValue={cp.website ?? ""} dir="ltr" placeholder="https://nx.sa" /></Field>
              <Field label="البريد الرئيسي"><Input name="company_email" defaultValue={cp.email ?? ""} dir="ltr" type="email" /></Field>
            </div>
          </div>

          {/* Offerings */}
          <div className={cn(tab === "offerings" ? "" : "hidden")}>
            <OfferingsEditor initial={offerings} />
          </div>

          {/* Templates */}
          <div className={cn(tab === "templates" ? "" : "hidden")}>
            <TemplatesEditor initial={templates as any} />
          </div>

          {/* Policies */}
          <div className={cn(tab === "policies" ? "space-y-4" : "hidden")}>
            <Field label="التعليمات العامة لـ Claude"><Textarea name="claudeGeneralInstructions" defaultValue={settings.claudeGeneralInstructions} rows={3} /></Field>
            <Field label="سياسة البحث والاستهداف"><Textarea name="researchPolicy" defaultValue={settings.researchPolicy} rows={3} /></Field>
            <Field label="سياسة التسويق والتواصل"><Textarea name="marketingPolicy" defaultValue={settings.marketingPolicy} rows={3} /></Field>
            <Field label="سياسة المتابعة وتحليل الأداء"><Textarea name="followupPolicy" defaultValue={settings.followupPolicy} rows={3} /></Field>
          </div>

          {/* Limits */}
          <div className={cn(tab === "limits" ? "space-y-4" : "hidden")}>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="عدد الشركات في كل جولة" hint="قلّله لتوفير استهلاك اشتراك Max.">
                <Input name="limit_maxCompaniesPerRun" type="number" min={1} max={100} defaultValue={lim.maxCompaniesPerRun ?? 15} />
              </Field>
              <Field label="الحد اليومي للرسائل">
                <Input name="limit_maxEmailsPerDay" type="number" min={0} max={500} defaultValue={lim.maxEmailsPerDay ?? 20} />
              </Field>
            </div>
            <Field label="عمق البحث">
              <Select name="limit_researchDepth" defaultValue={lim.researchDepth ?? "standard"}>
                <option value="light">خفيف (أسرع، أوفر)</option>
                <option value="standard">قياسي</option>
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
