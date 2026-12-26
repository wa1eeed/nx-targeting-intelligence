import Link from "next/link";
import { Rocket, CheckCircle2, Circle, ArrowLeft } from "lucide-react";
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
    { label: "أضف عرضاً/خدمة واحدة على الأقل", hint: "مع السعر لتوجيه المراسلات", done: offerings > 0, href: "/settings" },
    { label: "اربط Claude عبر MCP", hint: "انسخ رابط الموصّل في الإعدادات", done: !!env.mcpToken, href: "/settings" },
    { label: "اضبط الإرسال (Resend)", hint: "المُرسِل وعنوان الردّ", done: providerReady, href: "/settings" },
    { label: "أنشئ أول حملة استهداف", hint: "تعليمات Claude: ماذا تبيع ولمن", done: campaignCount > 0, href: "/campaigns/new" },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;

  const next = steps.find((s) => !s.done);

  return (
    <Card className="mb-6 overflow-hidden border-primary/25">
      <div className="h-1 grad-bg" />
      <CardContent className="pt-5 sm:pt-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl grad-bg text-white shadow-card">
              <Rocket className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold">لنجهّز منصتك</div>
              <div className="text-xs text-muted-foreground">أكمل الإعداد لتبدأ أول استهداف — {done} من {steps.length}</div>
            </div>
          </div>
          {next ? (
            <Link
              href={next.href}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg grad-bg text-white text-xs font-medium px-3 py-2 shadow-sm hover:brightness-110 transition-all max-w-full"
            >
              <span className="truncate">التالي: {next.label}</span><ArrowLeft className="size-3.5 shrink-0" />
            </Link>
          ) : null}
        </div>

        <div className="flex gap-1.5 mb-4">
          {steps.map((s, i) => (
            <div key={i} className={s.done ? "h-1.5 flex-1 rounded-full grad-bg" : "h-1.5 flex-1 rounded-full bg-muted"} />
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5">
          {steps.map((s, i) => (
            <Link
              key={i}
              href={s.href}
              className="flex items-start gap-2.5 rounded-lg p-2 -m-2 hover:bg-accent transition-colors"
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
