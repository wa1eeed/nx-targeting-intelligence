import Link from "next/link";
import {
  Building2,
  Target,
  Megaphone,
  Mail,
  Inbox,
  ListChecks,
  CalendarClock,
  FileText,
  Activity,
  Sparkles,
  CheckCircle2,
  XCircle,
  LayoutDashboard,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Timestamp } from "@/components/ui/timestamp";
import { QuickTask } from "@/components/quick-task";
import { TrendChart } from "@/components/trend-chart";
import { OpportunityStatusBadge, PriorityBadge } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  getDashboardStats,
  getPriorityOpportunities,
  getRecentOperations,
  getFunnel,
  getActivitySeries,
  getRevenue,
  getWeeklyResult,
} from "@/lib/services/stats";
import { getLatestBriefing, getRoundsSummary } from "@/lib/services/briefings";
import { RoundsBreakdown } from "@/components/rounds-breakdown";
import { getActiveCampaigns } from "@/lib/services/campaigns";
import { OnboardingCard } from "@/components/onboarding-card";
import { MetricDictionary } from "@/components/metric-dictionary";
import { AlertTriangle, Filter, ArrowLeft, Coins, Trophy, Repeat, CalendarCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [stats, briefing, priority, ops, campaigns, funnel, series, revenue, rounds, weekly] = await Promise.all([
    getDashboardStats(),
    getLatestBriefing(),
    getPriorityOpportunities(6),
    getRecentOperations(10),
    getActiveCampaigns(),
    getFunnel(),
    getActivitySeries(14),
    getRevenue(),
    getRoundsSummary(),
    getWeeklyResult(),
  ]);
  const sar = (halalas: number) => `${Math.round(halalas / 100).toLocaleString("en")} ر.س`;

  const conv = (() => {
    const s = funnel.stages;
    const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
    return [
      { label: "فرصة ← مؤهّلة", value: pct(s[1]?.count ?? 0, s[0]?.count ?? 0) },
      { label: "مؤهّلة ← تواصل", value: pct(s[2]?.count ?? 0, s[1]?.count ?? 0) },
      { label: "تواصل ← ردّ", value: pct(s[3]?.count ?? 0, s[2]?.count ?? 0) },
      // s[4] is Meeting (cumulative), not Won — the old label lied.
      { label: "ردّ ← اجتماع", value: pct(s[4]?.count ?? 0, s[3]?.count ?? 0) },
      { label: "اجتماع ← عرض سعر", value: pct(s[5]?.count ?? 0, s[4]?.count ?? 0) },
      { label: "عرض سعر ← فوز", value: pct(s[6]?.count ?? 0, s[5]?.count ?? 0) },
    ];
  })();

  const attention = [
    { icon: Inbox, count: stats.repliesReceived, label: "رد وصل من البداية — عالجه من ردود العملاء", href: "/inbox", chip: "bg-emerald-500/15 text-emerald-500" },
    { icon: FileText, count: stats.drafts, label: "رسالة تنتظر اعتمادك أو إرسالها", href: "/messages?campaignId=__all__", chip: "grad-bg text-white" },
    { icon: CalendarClock, count: stats.followupsDue, label: "جاء وقت متابعتها", href: "/opportunities?followupDue=1", chip: "bg-amber-500/15 text-amber-500" },
    { icon: ListChecks, count: stats.pendingTasks, label: "مهمة معلّقة بانتظار التنفيذ", href: "/tasks?lane=pending", chip: "bg-muted text-muted-foreground" },
  ].filter((a) => a.count > 0);

  return (
    <div className="animate-in space-y-5">
      <PageHeader
        icon={<LayoutDashboard className="size-5" />}
        title="الرئيسية"
        description="وش صاير اليوم، ووش يحتاج قرارك."
      />

      {/* Decision first: what needs the owner now, pipeline value beside it.
          No dark hero band, no setup card above the day's decisions. */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-label="وش يحتاجك الحين">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-600" />
              وش يحتاجك الحين
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col">
            {attention.length ? (
              <div className="my-auto divide-y divide-border">
                {attention.map((a, i) => {
                  const Icon = a.icon;
                  return (
                    <Link key={i} href={a.href} className="group flex min-h-11 items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-accent text-primary"><Icon className="size-[18px]" /></span>
                      <span className="num text-xl font-extrabold">{a.count}</span>
                      <span className="min-w-0 flex-1 text-sm leading-relaxed text-muted-foreground">{a.label}</span>
                      <ArrowLeft className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-2 py-1 text-sm text-muted-foreground">
                <CheckCircle2 className="size-4 text-emerald-600" />ما فيه شيء عاجل الحين.
              </div>
            )}
          </CardContent>
        </Card>

        <Card aria-label="قيمة الفرص المفتوحة">
          <CardContent className="flex h-full flex-col pt-5 sm:pt-5">
            <div className="text-[13px] font-medium text-muted-foreground">قيمة الفرص المفتوحة (تقديرية، ما انحسمت بعد)</div>
            <div className="money mt-1.5 text-[32px] font-extrabold leading-tight">
              {Math.round(funnel.pipelineValue).toLocaleString("en")} <span className="text-lg font-bold text-muted-foreground">ر.س</span>
            </div>
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between gap-2"><dt className="text-muted-foreground">فرص مؤهلة نشطة</dt><dd className="num font-bold">{stats.qualifiedOpportunities}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="text-muted-foreground">حملات نشطة</dt><dd className="num font-bold">{stats.activeCampaigns}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="text-muted-foreground">فوز من كل الفرص</dt><dd className="num font-bold">{funnel.winRate}%</dd></div>
            </dl>
            <div className="mt-auto flex gap-2 pt-5">
              <Link href="/opportunities" className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-bold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90">
                <Target className="size-4" />الفرص
              </Link>
              <Link href="/followups" className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[10px] border border-input bg-card px-4 text-sm font-bold shadow-xs transition-colors hover:bg-accent">
                <CalendarClock className="size-4" />المتابعات
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Last 7 days: one divided strip, one KPI rhythm */}
      <section aria-label="نتيجة آخر 7 أيام">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title">نتيجة آخر 7 أيام</h2>
          <span className="caption">اضغط أي رقم يفتح تفاصيله</span>
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border shadow-xs sm:grid-cols-4 lg:grid-cols-7">
          {[
            { label: "ردود مهتمة", value: weekly.interestedReplies, href: "/inbox", strong: true },
            { label: "اجتماعات جديدة", value: weekly.meetings, href: "/opportunities?stage=meeting", strong: true },
            { label: "صفقات رابحة", value: weekly.won, href: "/insights?tab=revenue", strong: true },
            { label: "كل الردود", value: weekly.replies, href: "/inbox", strong: false },
            { label: "أُرسلت", value: weekly.sent, href: "/messages?campaignId=__all__&lane=sent", strong: false },
            { label: "فُتحت", value: weekly.opened, href: "/messages?campaignId=__all__&lane=sent", strong: false },
            { label: "نُقرت", value: weekly.clicked, href: "/messages?campaignId=__all__&lane=sent", strong: false },
          ].map((m) => (
            <Link key={m.label} href={m.href} className="bg-card p-4 transition-colors hover:bg-accent/50">
              <div className={m.strong ? "num text-2xl font-extrabold text-primary" : "num text-2xl font-extrabold"}>{m.value}</div>
              <div className="mt-0.5 text-[13px] text-muted-foreground">{m.label}</div>
            </Link>
          ))}
        </div>
      </section>

      {revenue.wonCount > 0 ? (
        <Link href="/insights?tab=revenue" className="group block rounded-xl border border-border bg-card p-5 shadow-xs card-hover press">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"><Coins className="size-5" /></span>
              <div>
                <div className="text-xs font-medium text-muted-foreground">قيمة الصفقات الرابحة بالسنة (تقديرية، مو مبلغ انقبض)</div>
                <div className="money text-2xl font-extrabold leading-tight">{sar(revenue.annualRevenue)}</div>
              </div>
            </div>
            <div className="h-9 w-px bg-border/60 hidden sm:block" />
            <div className="flex items-center gap-2">
              <Repeat className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">الدخل السنوي المتكرر (الشهري × 12)</div>
                <div className="money text-base font-bold">{sar(revenue.arr)}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">صفقات رابحة</div>
                <div className="money text-base font-bold">{revenue.wonCount} · فوز {revenue.winRate}% من المحسومة</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <CalendarCheck className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">هذا الشهر</div>
                <div className="money text-base font-bold">{revenue.thisMonthCount} صفقة · {sar(revenue.thisMonthValue)}</div>
              </div>
            </div>
            <ArrowLeft className="ms-auto size-4 text-muted-foreground transition-transform group-hover:-translate-x-1" />
          </div>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard href="/targeting" label="الشركات المكتشفة" hint="كل الوقت" value={stats.companies} icon={<Building2 />} />
        <StatCard href="/opportunities?stage=qualifiedActive" label="الفرص المؤهلة النشطة" hint="مؤهلة حتى عرض سعر" value={stats.qualifiedOpportunities} icon={<Target />} tone="primary" />
        <StatCard href="/targeting?discovered=today" label="شركات اليوم" hint="اكتُشفت اليوم" value={stats.discoveredToday} icon={<Activity />} />
        <StatCard href="/campaigns?status=Active" label="الحملات النشطة" hint="بحالة نشطة" value={stats.activeCampaigns} icon={<Megaphone />} />
        <StatCard href="/messages?campaignId=__all__&lane=sent" label="رسائل مُرسلة" hint="كل الوقت" value={stats.sentTotal} icon={<Mail />} />
      </div>

      <MetricDictionary />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Quick assign */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                اطلب شغل من الذكاء الاصطناعي
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">اكتب وش تبغى بكلامك العادي، وبيبدأ فيه في جولته الجاية.</p>
            </CardHeader>
            <CardContent>
              <QuickTask campaigns={campaigns.map((c) => ({ id: c.id, name: c.name }))} />
            </CardContent>
          </Card>

          {/* Activity trend + conversion */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="size-4 text-primary" />
                وش صار في آخر 14 يوم
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TrendChart
                series={[
                  { label: "شركات", color: "#1d4470", values: series.map((d) => d.companies) },
                  { label: "فرص", color: "#2a7f8f", values: series.map((d) => d.opportunities) },
                  { label: "مُرسلة", color: "#b45309", values: series.map((d) => d.sent) },
                  { label: "ردود", color: "#1e8a5a", values: series.map((d) => d.replies) },
                ]}
              />
              <p className="mt-4 pt-4 border-t border-border text-xs font-bold">كم فرصة كملت من مرحلة للي بعدها — من البداية للحين</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                {conv.map((c) => (
                  <div key={c.label} className="text-center">
                    <div className="text-lg font-bold tabular-nums text-primary">{c.value}%</div>
                    <div className="text-xs text-muted-foreground leading-tight mt-0.5">{c.label}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Executive briefing */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                ملخص اليوم
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-3">
                <RoundsBreakdown summary={rounds} />
              </div>
              {briefing ? (
                <div className="rounded-xl border border-primary/15 bg-primary/5 p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="font-semibold">{briefing.title}</h3>
                    <Timestamp value={briefing.createdAt} className="text-xs text-muted-foreground" />
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{briefing.content}</p>
                  {Array.isArray(briefing.highlights) && briefing.highlights.length ? (
                    <ul className="mt-3 pt-3 border-t border-primary/15 space-y-1.5">
                      {(briefing.highlights as string[]).slice(0, 6).map((h, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm"><Sparkles className="size-3.5 text-primary mt-0.5 shrink-0" /><span>{String(h)}</span></li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border p-5 text-center">
                  <FileText className="size-6 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground leading-relaxed">الذكاء الاصطناعي ما كتب ملخص للحين. آخر ملخص يكتبه بعد كل جولة يظهر هنا.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Priority opportunities */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="size-4 text-primary" />
                أهم الفرص
              </CardTitle>
            </CardHeader>
            <CardContent>
              {priority.length ? (
                <div className="my-auto divide-y divide-border">
                  {priority.map((o) => (
                    <Link
                      key={o.id}
                      href={`/opportunities/${o.id}`}
                      className="flex items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{o.need}</div>
                        <div className="text-xs text-muted-foreground truncate flex items-center gap-1">
                          <Building2 className="size-3 shrink-0 opacity-70" />{o.company?.nameAr || o.company?.nameEn}
                          {o.campaign ? <span className="opacity-70">· {o.campaign.name}</span> : null}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs tabular-nums text-muted-foreground">{o.qualificationScore}%</span>
                        <PriorityBadge priority={o.priority} />
                        <OpportunityStatusBadge status={o.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="ما فيه فرص للحين"
                  description="ما فيه فرص للحين. إذا بحث الذكاء الاصطناعي ولقى شركات مناسبة، تظهر هنا."
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Funnel + recent operations */}
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Filter className="size-4 text-primary" />
                الفرص حسب المرحلة
              </CardTitle>
              <Link href="/insights" className="text-xs text-primary hover:underline">التفاصيل</Link>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {funnel.stages.map((s, i) => {
                  const first = Math.max(1, funnel.stages[0].count);
                  return (
                    <Link key={s.key} href={s.href} className="flex min-h-11 items-center gap-2.5 rounded-lg px-1 hover:bg-accent/50" title="افتح فرص هذي المرحلة">
                      <span className="w-24 text-xs text-muted-foreground shrink-0">{s.label}</span>
                      <div className="flex-1 h-4 rounded bg-muted overflow-hidden">
                        <div className="h-full rounded bg-primary" style={{ width: `${s.count === 0 ? 0 : Math.max(2, (s.count / first) * 100)}%`, opacity: 1 - i * 0.12 }} />
                      </div>
                      <span className="w-6 text-xs tabular-nums text-left">{s.count}</span>
                    </Link>
                  );
                })}
              </div>
              <div className="mt-3 pt-3 border-t border-border text-xs text-muted-foreground flex justify-between">
                <span>قيمة الفرص المفتوحة (تقديرية)</span>
                <span className="money font-bold text-foreground">{Math.round(funnel.pipelineValue).toLocaleString("en")} ر.س</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="size-4 text-primary" />
                آخر شغل تنفذ
              </CardTitle>
            </CardHeader>
            <CardContent>
              {ops.length ? (
                <ul className="space-y-3">
                  {ops.map((op) => (
                    <li key={op.id} className="flex items-start gap-2.5">
                      {op.status === "ok" ? (
                        <CheckCircle2 className="size-4 mt-0.5 text-emerald-500 shrink-0" />
                      ) : (
                        <XCircle className="size-4 mt-0.5 text-destructive shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm truncate">{op.summary}</div>
                        <div className="text-xs text-muted-foreground">
                          <span className="font-mono">{op.tool}</span> · {op.source} · {formatDateTime(op.createdAt)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  ما فيه شغل مسجل للحين. اللي يسويه الذكاء الاصطناعي أو تسويه من هنا يظهر في هالمكان.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <OnboardingCard />
    </div>
  );
}
