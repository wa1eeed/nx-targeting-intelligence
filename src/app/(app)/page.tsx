import Link from "next/link";
import {
  House, Inbox, Sparkles, FileText, TriangleAlert, ListChecks, CalendarClock,
  ArrowLeft, CheckCircle2, Megaphone, ShieldCheck, Send, History,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { OnboardingCard } from "@/components/onboarding-card";
import { cn } from "@/lib/utils";
import { formatFullTimestamp } from "@/lib/utils";
import { getHomeSummary } from "@/lib/services/home-summary";
import { campaignStateLabel, type HomeDecisionKey } from "@/lib/home-summary";

export const dynamic = "force-dynamic";

/**
 * الرئيسية = خلاصات القرار أولاً (المالك 2027-01-01): كل ما يحتاج
 * اعتمادنا بخلاصة سريعة وعدد ورابط، ثم حالة الحملات بصدق، صحة
 * الإرسال، مؤشرات الجدوى، اللي بيطلع بعد شوي، وآخر نشاط.
 * نقد السابق: «قيمة فرص 0» كانت تتصدر بلا قرار، والردود تنحسب كل
 * الوارد لا المفتوح، ولا أثر لحالة الحملة الموقوفة ولا صحة القياس.
 * كل عدد من تعريفه الوحيد القائم — الرئيسية ما تخترع عدّاداً.
 */
const DECISION_ICONS: Record<HomeDecisionKey, typeof Inbox> = {
  replies: Inbox, instructions: Sparkles, messages: FileText,
  tasksFailed: TriangleAlert, tasksPending: ListChecks, followups: CalendarClock,
};

export default async function DashboardPage() {
  const h = await getHomeSummary();
  const k = h.kpis;
  const g = h.bounceGuard;
  const measurementSuspect = !!k?.measurementHealth?.suspect;

  return (
    <div className="animate-in space-y-6">
      {/* لوحة قرار بتدرج أخضر مزرق — مستلهمة من تصميم Figma، نفس العناصر */}
      <section className="overflow-hidden rounded-[22px] bg-gradient-to-l from-[#046077] via-[#075a72] to-[#0b3556] p-5 text-white shadow-md sm:p-7" aria-label="لوحة القرار">
      <div className="[&_h1]:text-white [&_p]:text-white/85 [&_.bg-accent]:bg-transparent [&_.bg-accent]:text-white">
      <PageHeader
        icon={<House className="size-5" />}
        title="الرئيسية"
        description={h.decisionTotal > 0
          ? `${h.decisionTotal} شيء يحتاج قرارك أو متابعتك — هذي خلاصتها، وكل وحدة توديك لمكان قرارها.`
          : "ما فيه شيء يحتاج قرارك الحين. هذي خلاصة المنصة كاملة."}
      />
      </div>

      {/* ١) خلاصات الاعتماد والقرار */}
      <section aria-label="وش يحتاج اعتمادك">
        <h2 className="section-title mb-3 text-white">وش يحتاج اعتمادك</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {h.decisions.map((d) => {
            const Icon = DECISION_ICONS[d.key];
            const active = d.count > 0;
            return (
              <Link
                key={d.key}
                href={d.href}
                className={cn(
                  "group flex min-h-11 items-start gap-3 rounded-[18px] border border-white/20 bg-white/10 p-4 text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                  active && d.urgent && "border-red-300/70 bg-red-500/15",
                  !active && "opacity-75",
                )}
              >
                <Icon className="mt-1 size-6 shrink-0 text-white" strokeWidth={1.7} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="num text-[28px] font-extrabold leading-none">{d.count}</span>
                    <span className="text-sm font-bold leading-snug">{d.label}</span>
                  </span>
                  <span className="mt-1 block text-[13px] leading-relaxed text-white/80">
                    {active ? d.hint : "لا شيء الحين"}
                  </span>
                </span>
                <ArrowLeft className="mt-1 size-4 shrink-0 text-white/70 transition group-hover:-translate-x-0.5 group-hover:text-white" aria-hidden />
              </Link>
            );
          })}
        </div>
        {h.decisionTotal === 0 && (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/90">
            <CheckCircle2 className="size-5 shrink-0 text-emerald-300" strokeWidth={1.7} aria-hidden />
            صندوق قراراتك فارغ. أي مقترح أو رد أو مهمة تحتاجك بتظهر هنا أول ما توصل.
          </p>
        )}
      </section>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ٢) حالة الحملات بصدق */}
        <Card aria-label="حالة الحملات" className="rounded-[22px] shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="size-6 text-[#046077]" strokeWidth={1.7} aria-hidden /> الحملات
              <span className="text-[13px] font-medium text-muted-foreground">
                {h.activeCampaigns > 0 ? `${h.activeCampaigns} ترسل الحين` : "ما فيه حملة ترسل الحين"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {h.campaigns.length ? (
              <div className="divide-y divide-border">
                {h.campaigns.map((c) => {
                  const s = campaignStateLabel(c);
                  return (
                    <Link key={c.id} href={`/campaigns/${c.id}`} className="group flex min-h-11 items-center gap-3 py-2.5">
                      <span className={cn("size-2.5 shrink-0 rounded-full",
                        s.tone === "ok" ? "bg-emerald-500" : s.tone === "warn" ? "bg-amber-500" : "bg-muted-foreground/40")} aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                      <span className={cn("shrink-0 text-[13px] font-bold",
                        s.tone === "ok" ? "text-emerald-600" : s.tone === "warn" ? "text-amber-600" : "text-muted-foreground")}>
                        {s.label}
                      </span>
                      <ArrowLeft className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                ما عندك حملات بعد. <Link href="/campaigns/new" className="font-bold text-primary underline">أطلق حملة جديدة</Link> من المعالج خطوة خطوة.
              </p>
            )}
            {h.live && (
              <p className="mt-3 border-t border-border pt-3 text-[13px] leading-relaxed text-muted-foreground">
                {h.live.sentence}
              </p>
            )}
          </CardContent>
        </Card>

        {/* ٣) صحة الإرسال والقياس */}
        <Card aria-label="صحة الإرسال والقياس" className="rounded-[22px] shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-6 text-[#046077]" strokeWidth={1.7} aria-hidden /> صحة الإرسال والقياس
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {g ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">الارتداد آخر {g.windowDays} أيام ({g.bounced} من {g.sent})</span>
                  <span className={cn("num font-extrabold", g.blocked ? "text-destructive" : g.bounceRatePct > 5 ? "text-amber-600" : "text-emerald-600")}>
                    {g.bounceRatePct}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`الارتداد ${g.bounceRatePct}% وحد الإيقاف ${g.maxRatePct}%`}>
                  <div className={cn("h-full rounded-full", g.blocked ? "bg-destructive" : g.bounceRatePct > 5 ? "bg-gradient-to-l from-amber-400 to-amber-600" : "bg-gradient-to-l from-[#0aa6a6] to-[#046077]")}
                    style={{ width: `${Math.min(100, g.maxRatePct > 0 ? (g.bounceRatePct / g.maxRatePct) * 100 : 0)}%` }} />
                </div>
                <p className="text-[13px] text-muted-foreground">
                  حد إيقاف الإرسال التلقائي عندك {g.maxRatePct}% — {g.blocked ? "الإرسال موقوف بهذا الحد الحين" : "الإرسال مو موقوف بهذا الحد"}.
                  {g.reasonAr ? ` ${g.reasonAr}` : ""}
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">تعذر قراءة حالة سلامة الإرسال الحين.</p>
            )}
            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <span className="text-muted-foreground">عناوين ممنوعة من الإرسال (قائمة المنع)</span>
              <span className="num font-extrabold">{h.suppressionTotal}</span>
            </div>
            <div className={cn("rounded-[10px] p-3 text-[13px] leading-relaxed",
              measurementSuspect ? "bg-destructive/10 text-destructive" : "bg-muted/60 text-muted-foreground")}>
              {k ? k.measurementHealth.note : "قياس الفتح: لا بيانات كافية للحكم بعد."}
            </div>
            <Link href="/settings#deliverability" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary">
              إعدادات سلامة الإرسال <ArrowLeft className="size-4" aria-hidden />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* ٤) مؤشرات الجدوى — من أول ما بديت، بتعريفاتها الصادقة */}
      <section aria-label="مؤشرات الجدوى">
        <h2 className="section-title mb-2.5">
          مؤشرات الجدوى <span className="text-[13px] font-medium text-muted-foreground">من أول ما بديت — التفاصيل في <Link href="/insights" className="font-bold text-primary underline">الأرقام والنتائج</Link></span>
        </h2>
        {k ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "رسائل طلعت", value: k.sent, hint: "شاملة المرتدة" },
              { label: "وصلت", value: k.delivered, hint: k.sent ? `${Math.round((k.delivered / k.sent) * 100)}% من الطالعة` : "—" },
              { label: "انفتحت", value: k.opened, hint: measurementSuspect ? "قياسها مشكوك الحين" : "فتحة مسجلة" },
              { label: "انضغط رابطها", value: k.clicked, hint: "نقرة مسجلة" },
              { label: "ردود إيجابية", value: k.positiveReplies, hint: `${k.positiveReplyRatePercent}% من المتواصل معهم`, strong: true },
              { label: "اجتماعات فأعلى", value: k.meetings, hint: `${k.meetingsPer100Sent} لكل 100 رسالة`, strong: true },
            ].map((m) => (
              <div key={m.label} className="rounded-[18px] border border-border bg-card p-4 shadow-xs">
                <div className={cn("num text-[28px] font-extrabold leading-none",
                  m.value === 0 ? "text-muted-foreground/60" : m.strong ? "text-primary" : undefined)}>
                  {m.value}
                </div>
                <div className="mt-0.5 text-[13px] font-medium">{m.label}</div>
                <div className="text-xs text-muted-foreground">{m.hint}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
            ما فيه إرسال بعد، فما فيه مؤشرات جدوى تنحسب. أول ما تطلع رسائل تظهر هنا بأرقامها الحقيقية.
          </p>
        )}
        {h.weekly && (
          <p className="mt-2.5 text-[13px] text-muted-foreground">
            آخر 7 أيام: طلعت <span className="num font-bold text-foreground">{h.weekly.sent}</span>،
            انفتحت <span className="num font-bold text-foreground">{h.weekly.opened}</span>،
            ردود مهتمة <span className="num font-bold text-foreground">{h.weekly.interestedReplies}</span>،
            اجتماعات جديدة <span className="num font-bold text-foreground">{h.weekly.meetings}</span>.
          </p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ٥) اللي بيطلع بعد شوي */}
        <Card aria-label="اللي بيطلع بعد شوي" className="rounded-[22px] shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="size-6 text-[#046077]" strokeWidth={1.7} aria-hidden /> اللي بيطلع بعد شوي
            </CardTitle>
          </CardHeader>
          <CardContent>
            {h.live?.nextFive.length ? (
              <div className="divide-y divide-border">
                {h.live.nextFive.map((n) => (
                  <div key={n.id} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-sm font-medium">{n.company ?? n.title}</span>
                      <span className="num shrink-0 text-[13px] font-bold" dir="ltr">{formatFullTimestamp(n.plannedAt)}</span>
                    </div>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                      {n.campaignName ? `${n.campaignName} · ` : ""}{n.deferReason ?? "مجدولة في نافذة الإرسال"}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-muted-foreground">
                ما فيه رسائل في طابور الإرسال الحين
                {h.activeCampaigns === 0 ? " — لأن ما فيه حملة نشطة ترسل. أول ما تنطلق حملة يظهر طابورها هنا بمواعيده." : "."}
              </p>
            )}
            {h.live && (h.live.counts.approved > 0 || h.live.counts.scheduledLater > 0) && (
              <p className="mt-3 border-t border-border pt-3 text-[13px] text-muted-foreground">
                معتمدة تنتظر دورها <span className="num font-bold text-foreground">{h.live.counts.approved}</span> ·
                مجدولة لاحقاً <span className="num font-bold text-foreground">{h.live.counts.scheduledLater}</span> — ما عليك شيء فيها.
              </p>
            )}
          </CardContent>
        </Card>

        {/* ٦) آخر نشاط */}
        <Card aria-label="آخر نشاط" className="rounded-[22px] shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="size-6 text-[#046077]" strokeWidth={1.7} aria-hidden /> آخر نشاط
            </CardTitle>
          </CardHeader>
          <CardContent>
            {h.recent.length ? (
              <div className="divide-y divide-border">
                {h.recent.map((r) => (
                  <div key={r.id} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="min-w-0 text-sm leading-relaxed">{r.summary}</span>
                    <span className="num shrink-0 text-xs text-muted-foreground" dir="ltr">{formatFullTimestamp(r.createdAt)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">ما فيه نشاط مسجل بعد. أول عملية تنفذها المنصة تظهر هنا.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* قائمة الإعداد تظهر بس إذا ما اكتملت، وتختفي نهائياً بعدها. */}
      <OnboardingCard />
    </div>
  );
}
