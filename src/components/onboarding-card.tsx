import Link from "next/link";
import { CheckCircle2, Circle, ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { getSettings } from "@/lib/services/settings";
import { getEmailProvider } from "@/lib/email/provider";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";

/** First-run guide. Renders nothing once setup is complete. */
export async function OnboardingCard() {
  const [settings, campaignCount] = await Promise.all([getSettings(), prisma.campaign.count()]);
  const cp = (settings.companyProfile ?? {}) as Record<string, string>;
  const offerings = Array.isArray(settings.offerings) ? settings.offerings.length : 0;
  const providerReady = getEmailProvider().configured;

  const steps = [
    { label: "عرّف معلومات شركتك", hint: "الملف التجاري في الإعدادات", done: !!cp.legalName, href: "/settings" },
    { label: "أضف عرضاً/خدمة واحدة على الأقل", hint: "مع السعر لتوجيه الرسائل", done: offerings > 0, href: "/settings" },
    { label: "اربط Claude عبر MCP", hint: "انسخ رابط الموصّل في الإعدادات", done: !!env.mcpToken, href: "/settings" },
    { label: "اضبط الإرسال (Resend)", hint: "المُرسِل وعنوان الردّ", done: providerReady, href: "/settings" },
    { label: "أنشئ أول حملة استهداف", hint: "تعليمات Claude: ماذا تبيع ولمن", done: campaignCount > 0, href: "/campaigns/new" },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;

  const next = steps.find((s) => !s.done);

  return (
    <Card>
      <CardContent className="pt-5 sm:pt-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <div className="text-[15px] font-extrabold">إعداد المنصة</div>
              <div className="text-[13px] text-muted-foreground">اكتمل {done} من {steps.length} — الباقي خطوات قصيرة من الإعدادات.</div>
            </div>
          </div>
          {next ? (
            <Link
              href={next.href}
              className="inline-flex min-h-11 max-w-full shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-primary px-4 text-sm font-bold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              <span className="truncate">التالي: {next.label}</span><ArrowLeft className="size-3.5 shrink-0" />
            </Link>
          ) : null}
        </div>

        <div className="flex gap-1.5 mb-4">
          {steps.map((s, i) => (
            <div key={i} className={s.done ? "h-1.5 flex-1 rounded-full bg-primary" : "h-1.5 flex-1 rounded-full bg-muted"} />
          ))}
        </div>

        <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => (
            <Link
              key={i}
              href={s.href}
              className="flex min-h-11 items-center gap-2.5 rounded-lg px-2 hover:bg-muted transition-colors"
            >
              {s.done ? (
                <CheckCircle2 className="size-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <Circle className="size-4 text-muted-foreground shrink-0 mt-0.5" />
              )}
              <span className="min-w-0">
                <span className={`text-sm ${s.done ? "text-muted-foreground line-through" : "font-medium"}`}>{s.label}</span>
                {!s.done ? <span className="block text-xs text-muted-foreground">{s.hint}</span> : null}
              </span>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
