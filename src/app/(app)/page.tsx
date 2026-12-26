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
    { icon: Inbox, count: stats.repliesReceived, label: "ردّ وارد (كل الوقت) — المعالجة من الوارد", href: "/inbox", chip: "bg-emerald-500/15 text-emerald-500" },
    { icon: FileText, count: stats.drafts, label: "مسودّة ومعتمدة في الطابور (شاملة مجدولة لاحقاً)", href: "/messages?campaignId=__all__", chip: "grad-bg text-white" },
    { icon: CalendarClock, count: stats.followupsDue, label: "متابعة مستحقّة", href: "/opportunities?followupDue=1", chip: "bg-amber-500/15 text-amber-500" },
    { icon: ListChecks, count: stats.pendingTasks, label: "مهمة معلّقة لـ Claude", href: "/tasks?lane=pending", chip: "bg-muted text-muted-foreground" },
  ].filter((a) => a.count > 0);

  return (
    <div className="animate-in">
      <PageHeader
        icon={<LayoutDashboard className="size-5" />}
        title="مركز القيادة"
        description="نظرة حية على الاستهداف والتسويق وتطوير الأعمال. كل الأرقام من قاعدة البيانات الفعلية."
      />

      <OnboardingCard />

      {/* Hero — the one signature gradient moment */}
      <div className="relative mb-6 overflow-hidden rounded-3xl grad-bg text-white shadow-pop">
        <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -left-10 bottom-0 size-48 rounded-full bg-black/10 blur-2xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6 p-6 md:p-7">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-widest text-white/70">Pipeline مفتوح (قيم تقديرية، غير محسومة)</div>
            <div className="mt-1 text-4xl md:text-5xl font-extrabold tabular-nums leading-none">
              {Math.round(funnel.pipelineValue).toLocaleString("en")} <span className="text-2xl font-bold text-white/80">ر.س</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-white/85">
              <span className="inline-flex items-center gap-1.5"><Target className="size-4" />{stats.qualifiedOpportunities} فرصة مؤهّلة نشطة (حتى عرض سعر)</span>
              <span className="inline-flex items-center gap-1.5"><Megaphone className="size-4" />{stats.activeCampaigns} حملة نشطة</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-4" />{funnel.winRate}٪ فوز من كل الفرص</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/followups" className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 h-11 text-sm font-semibold backdrop-blur-sm ring-1 ring-white/20 hover:bg-white/25 transition-colors press">
              <CalendarClock className="size-4" />المتابعات
            </Link>
            <Link href="/opportunities" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 h-11 text-sm font-semibold text-primary shadow-sm hover:bg-white/90 transition-colors press">
              <Target className="size-4" />الفرص
            </Link>
          </div>
        </div>
      </div>

      <Card className="mb-6" aria-label="نتيجة آخر 7 أيام">
        <CardContent className="pt-5 sm:pt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold">نتيجة آخر 7 أيام</span>
            <span className="text-xs text-muted-foreground">النتائج أولاً، والنشاط ثانياً</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: "ردود مهتمة", value: weekly.interestedReplies, href: "/inbox", strong: true },
              { label: "اجتماعات جديدة", value: weekly.meetings, href: "/opportunities?stage=meeting", strong: true },
              { label: "صفقات مكسوبة", value: weekly.won, href: "/insights?tab=revenue", strong: true },
              { label: "كل الردود", value: weekly.replies, href: "/inbox", strong: false },
              { label: "أُرسلت", value: weekly.sent, href: "/messages?campaignId=__all__&lane=sent", strong: false },
              { label: "فُتحت", value: weekly.opened, href: "/messages?campaignId=__all__&lane=sent", strong: false },
              { label: "نُقرت", value: weekly.clicked, href: "/messages?campaignId=__all__&lane=sent", strong: false },
            ].map((m) => (
              <Link key={m.label} href={m.href} className="rounded-xl border border-border p-3 transition-colors hover:border-primary/40 hover:bg-accent/40">
                <div className={m.strong ? "text-2xl font-extrabold tabular-nums text-primary" : "text-xl font-bold tabular-nums"}>{m.value}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{m.label}</div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardContent className="pt-5 sm:pt-6">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="size-4 text-amber-500" />
            <span className="text-sm font-bold">ما يحتاج انتباهك الآن</span>
          </div>
          {attention.length ? (
            <div className="grid sm:grid-cols-2 gap-2.5">
              {attention.map((a, i) => {
                const Icon = a.icon;
                return (
                  <Link
                    key={i}
                    href={a.href}
                    className="group flex items-center gap-3 rounded-xl border border-border p-3 hover:border-primary/40 hover:bg-accent/40 transition-colors"
                  >
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", a.chip)}><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="text-lg font-bold tabular-nums">{a.count}</span>{" "}
                      <span className="text-sm text-muted-foreground">{a.label}</span>
                    </span>
                    <ArrowLeft className="size-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" />لا مهام عاجلة الآن — كل شيء تحت السيطرة.
            </div>
          )}
        </CardContent>
      </Card>

      {revenue.wonCount > 0 ? (
        <Link href="/insights?tab=revenue" className="group mb-6 block overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-l from-emerald-500/[0.08] to-primary/[0.06] p-5 card-elev transition-all duration-300 hover:scale-[1.005] press">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"><Coins className="size-5" /></span>
              <div>
                <div className="text-xs font-medium text-muted-foreground">قيمة صفقات مكسوبة موحّدة سنوياً (شاملة مرة واحدة وتقديرات، ليست محصّلاً)</div>
                <div className="text-2xl font-extrabold tabular-nums leading-tight">{sar(revenue.annualRevenue)}</div>
              </div>
            </div>
            <div className="h-9 w-px bg-border/60 hidden sm:block" />
            <div className="flex items-center gap-2">
              <Repeat className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">ARR (الشهري ×12 فقط، عدا السنوي)</div>
                <div className="text-base font-bold tabular-nums">{sar(revenue.arr)}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">صفقات مكسوبة</div>
                <div className="text-base font-bold tabular-nums">{revenue.wonCount} · فوز {revenue.winRate}٪ من المحسومة</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <CalendarCheck className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">هذا الشهر</div>
                <div className="text-base font-bold tabular-nums">{revenue.thisMonthCount} صفقة · {sar(revenue.thisMonthValue)}</div>
              </div>
            </div>
            <ArrowLeft className="ms-auto size-4 text-muted-foreground transition-transform group-hover:-translate-x-1" />
          </div>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-6">
        <StatCard href="/targeting" label="الشركات المكتشفة" hint="كل الوقت" value={stats.companies} icon={<Building2 className="size-4" />} />
        <StatCard href="/opportunities?stage=qualifiedActive" label="الفرص المؤهلة النشطة" hint="مؤهلة حتى عرض سعر" value={stats.qualifiedOpportunities} icon={<Target className="size-4" />} tone="primary" />
        <StatCard href="/targeting?discovered=today" label="اكتشافات اليوم" hint="مكتشفة اليوم" value={stats.discoveredToday} icon={<Activity className="size-4" />} />
        <StatCard href="/campaigns?status=Active" label="الحملات النشطة" hint="بحالة نشطة" value={stats.activeCampaigns} icon={<Megaphone className="size-4" />} />
        <StatCard href="/messages?campaignId=__all__" label="مسودات ومعتمدة" hint="في الحملات الشغالة عدا المجمّدة، شاملة مجدولة لاحقاً" value={stats.drafts} icon={<FileText className="size-4" />} />
        <StatCard href="/messages?campaignId=__all__&lane=sent" label="رسائل مُرسلة" hint="كل الوقت، شاملة في الطابور" value={stats.sentTotal} icon={<Mail className="size-4" />} />
        <StatCard href="/inbox" label="ردود واردة" hint="كل الوقت" value={stats.repliesReceived} icon={<Inbox className="size-4" />} tone="success" />
        <StatCard href="/tasks?lane=pending" label="مهام معلقة" hint="بانتظار Claude" value={stats.pendingTasks} icon={<ListChecks className="size-4" />} tone="warning" />
        <StatCard href="/opportunities?followupDue=1" label="متابعات مستحقة" hint="موعدها اليوم أو فات" value={stats.followupsDue} icon={<CalendarClock className="size-4" />} tone="warning" />
      </div>

      <div className="mb-6">
        <MetricDictionary />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Quick assign */}
          <Card className="relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 grad-bg" />
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg grad-bg text-white shadow-card"><Sparkles className="size-4" /></span>
                <span className="grad-text">تكليف سريع لـ Claude</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">اكتب بلغتك الطبيعية ما تريده من Claude — يقرأه ويبدأ تنفيذه في جولته القادمة.</p>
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
                النشاط · آخر ١٤ يوماً
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TrendChart
                series={[
                  { label: "شركات", color: "#6366f1", values: series.map((d) => d.companies) },
                  { label: "فرص", color: "#0ea5e9", values: series.map((d) => d.opportunities) },
                  { label: "مُرسلة", color: "#f59e0b", values: series.map((d) => d.sent) },
                  { label: "ردود", color: "#10b981", values: series.map((d) => d.replies) },
                ]}
              />
              <p className="mt-4 pt-4 border-t border-border text-xs font-bold">تحويل القمع التراكمي — كل الوقت (ليس آخر ١٤ يوماً)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                {conv.map((c) => (
                  <div key={c.label} className="text-center">
                    <div className="text-lg font-bold tabular-nums text-primary">{c.value}٪</div>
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
                الإحاطة التنفيذية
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
                  <p className="text-sm text-muted-foreground leading-relaxed">لم يكتب Claude إحاطة بعد. ستظهر هنا أحدث إحاطة تنفيذية ينشرها بعد كل جولة عمل.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Priority opportunities */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="size-4 text-primary" />
                الفرص ذات الأولوية
              </CardTitle>
            </CardHeader>
            <CardContent>
              {priority.length ? (
                <div className="divide-y divide-border">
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
                        <span className="text-xs tabular-nums text-muted-foreground">{o.qualificationScore}٪</span>
                        <PriorityBadge priority={o.priority} />
                        <OpportunityStatusBadge status={o.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="لا توجد فرص بعد"
                  description="ستظهر الفرص المؤهلة هنا بعد أن يسجّلها Claude من خلال مهام البحث."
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
                قمع المبيعات
              </CardTitle>
              <Link href="/insights" className="text-xs text-primary hover:underline">التفاصيل</Link>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {funnel.stages.map((s, i) => {
                  const first = Math.max(1, funnel.stages[0].count);
                  return (
                    <Link key={s.key} href={s.href} className="flex min-h-11 items-center gap-2.5 rounded-lg px-1 hover:bg-accent/50" title="افتح قائمة هذه المرحلة — نفس الرقم">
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
                <span>قيمة الـ pipeline المفتوح (تقديرية)</span>
                <span className="text-foreground tabular-nums">{Math.round(funnel.pipelineValue).toLocaleString("en")} ر.س</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="size-4 text-primary" />
                آخر عمليات Claude الفعلية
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
                  لم تُسجَّل عمليات بعد. تظهر هنا العمليات الحقيقية التي تمت عبر MCP أو الواجهة.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
