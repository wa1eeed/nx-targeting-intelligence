import Link from "next/link";
import {
  House,
  Inbox,
  FileText,
  CalendarClock,
  ListChecks,
  BookCheck,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { OnboardingCard } from "@/components/onboarding-card";
import { cn } from "@/lib/utils";
import {
  getDashboardStats,
  getFunnel,
  getWeeklyResult,
} from "@/lib/services/stats";

export const dynamic = "force-dynamic";

/**
 * الرئيسية = وش يحتاج قراري اليوم فقط (حكم المالك 2026-12-29).
 * ثلاث كتل وتنتهي الصفحة: وش يحتاجك الحين، قيمة الفرص مختصرة،
 * ونتيجة آخر 7 أيام شريط واحد. أهم الفرص في /opportunities،
 * اطلب شغل في /tasks، الملخص والجولات في تفاصيل الحملة،
 * والأرقام التفصيلية في /insights — ما انحذفت وظيفة بلا بديل.
 */
export default async function DashboardPage() {
  const [stats, funnel, weekly] = await Promise.all([
    getDashboardStats(),
    getFunnel(),
    getWeeklyResult(),
  ]);

  // مرتبة بالأهمية: أول بند هو الإجراء الأساسي الواضح، والباقي هادي.
  const attention = [
    { icon: Inbox, count: stats.repliesReceived, label: "رد عميل وصل وينتظر ردك", href: "/inbox" },
    { icon: FileText, count: stats.drafts, label: "رسالة تنتظر قرارك", href: "/messages?campaignId=__all__" },
    { icon: CalendarClock, count: stats.followupsDue, label: "متابعة جاء وقتها", href: "/opportunities?followupDue=1" },
    { icon: ListChecks, count: stats.pendingTasks, label: "مهمة معلقة", href: "/tasks?lane=pending" },
    { icon: BookCheck, count: stats.pendingLessons, label: "تعليمة مقترحة تنتظر اعتمادك", href: "/settings#writing" },
  ].filter((a) => a.count > 0);

  return (
    <div className="animate-in space-y-5">
      <PageHeader
        icon={<House className="size-5" />}
        title="الرئيسية"
        description="وش يحتاج قرارك اليوم."
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-label="وش يحتاجك الحين">
          <CardHeader>
            <CardTitle>وش يحتاجك الحين</CardTitle>
          </CardHeader>
          <CardContent>
            {attention.length ? (
              <div className="divide-y divide-border">
                {attention.map((a, i) => {
                  const Icon = a.icon;
                  const primary = i === 0;
                  return (
                    <Link
                      key={a.href}
                      href={a.href}
                      className={cn(
                        "group flex min-h-11 items-center gap-3 rounded-[10px] px-2 py-3 transition-colors",
                        primary ? "bg-accent hover:bg-accent/80" : "hover:bg-muted/60",
                      )}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-card text-primary">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="num text-xl font-extrabold">{a.count}</span>
                      <span className="min-w-0 flex-1 text-sm font-medium leading-relaxed">{a.label}</span>
                      {primary ? (
                        <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-sm font-bold text-primary-foreground">
                          ابدأ هنا
                          <ArrowLeft className="size-4" aria-hidden />
                        </span>
                      ) : (
                        <ArrowLeft className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
                      )}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-hidden />
                ما فيه شيء يحتاجك الحين. كل شيء ماشي.
              </div>
            )}
          </CardContent>
        </Card>

        <Card aria-label="قيمة تقديرية أغلبها غير مدخلة">
          <CardContent className="flex h-full flex-col pt-5 sm:pt-5">
            <div className="text-[13px] font-medium text-muted-foreground">
              {funnel.pipelineLabel}
              <span className="block text-xs">{funnel.pipelineValuedCount} مدخلة القيمة من {funnel.openCount} مفتوحة ({funnel.pipelineCoveragePercent}%) — مو توقع دخل</span>
            </div>
            <div className="money mt-1.5 text-[32px] font-extrabold leading-tight">
              {Math.round(funnel.pipelineValue).toLocaleString("en")}{" "}
              <span className="text-lg font-bold text-muted-foreground">ر.س</span>
            </div>
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">فرص مؤهلة نشطة</dt>
                <dd className="num font-bold">{stats.qualifiedOpportunities}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">فوز من كل الفرص</dt>
                <dd className="num font-bold">{funnel.winRate}%</dd>
              </div>
            </dl>
            <div className="mt-auto pt-5">
              <Link
                href="/opportunities"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-input px-4 text-sm font-bold transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                شوف الفرص
                <ArrowLeft className="size-4" aria-hidden />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <section aria-label="نتيجة آخر 7 أيام">
        <h2 className="section-title mb-2.5">نتيجة آخر 7 أيام</h2>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border shadow-xs sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "ردود مهتمة", value: weekly.interestedReplies, href: "/inbox", strong: true },
            { label: "اجتماعات جديدة", value: weekly.meetings, href: "/opportunities?stage=meeting", strong: true },
            { label: "صفقات رابحة", value: weekly.won, href: "/insights?tab=revenue", strong: true },
            { label: "أُرسلت", value: weekly.sent, href: "/messages?campaignId=__all__&tab=sent", strong: false },
            { label: "فُتحت", value: weekly.opened, href: "/messages?campaignId=__all__&tab=sent&filter=opened", strong: false },
            { label: "نُقرت", value: weekly.clicked, href: "/messages?campaignId=__all__&tab=sent&filter=clicked", strong: false },
          ].map((m) => (
            <Link key={m.label} href={m.href} className="min-h-11 bg-card p-4 transition-colors hover:bg-accent/50">
              <div
                className={cn(
                  "num text-2xl font-extrabold",
                  m.value === 0
                    ? "text-muted-foreground/60"
                    : m.strong
                      ? "text-primary"
                      : undefined,
                )}
              >
                {m.value}
              </div>
              <div className="mt-0.5 text-[13px] text-muted-foreground">{m.label}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* يظهر بس إذا الإعداد ما اكتمل، ويختفي نهائياً بعده — ما له بديل ثاني. */}
      <OnboardingCard />
    </div>
  );
}
