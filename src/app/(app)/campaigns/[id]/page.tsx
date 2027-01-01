import Link from "next/link";
import { isHumanReplyEmail } from "@/lib/reply-classify";
import { notFound } from "next/navigation";
import { ArrowRight, Pencil, Building2, Target, Mail, TrendingUp, History, CheckCircle2, XCircle, Clock, PlayCircle, Paperclip, Route, Send, BarChart3, Trophy, Megaphone, SlidersHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/stat-card";
import {
  CampaignStatusBadge,
  TaskStatusBadge,
  EmailStatusBadge,
  FitBadge,
  campaignModeLabel,
  priorityLabel,
} from "@/lib/labels";
import { timeAgo, formatDate } from "@/lib/utils";
import { getCampaignDetails, getCampaignMetrics } from "@/lib/services/campaigns";
import { funnelSteps } from "@/lib/countdown";
import { CampaignToggle, DeleteCampaign, ArchiveCampaign } from "../campaign-actions";
import { getCampaignDeleteImpact } from "@/lib/services/campaign-lifecycle";
import { ResumePreviewButton } from "../resume-preview";
import { CampaignRunPath } from "./run-path";
import { CampaignAssetsEditor } from "./assets-editor";
import { JourneyEditor } from "./journey-editor";
import { getEmailSignature } from "@/lib/services/settings";
import { EmailJourneyPanel } from "@/components/outreach/email-journey-panel";
import { JourneyAnalytics } from "@/components/outreach/journey-analytics";
import { AbResultsPanel } from "@/components/outreach/growth-panels";
import { UrlTabs, resolveTab } from "@/components/ui/url-tabs";
import { isCampaignSendingPaused, countPendingJourney } from "@/lib/services/journey";
import { getLatestBriefing, getRoundsSummary, getBriefingBounds, roundForDate } from "@/lib/services/briefings";
import { RoundsBreakdown } from "@/components/rounds-breakdown";
import { listLandingByCampaign, listLinkableLandingPages } from "@/lib/services/landing-pages";
import { CampaignLandingPages } from "./campaign-landing";
import { getScheduledSends } from "@/lib/services/outreach-journey";
import { CampaignContactsTable, type ContactRow } from "./contacts-table";
import { Globe, Users } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { PauseCircle } from "lucide-react";
import { LiveStatusPanel } from "@/components/outreach/live-status-panel";
import { sliceLabel } from "@/lib/metrics";
import { EntityCard } from "@/components/ui/entity-card";
import { OpportunityCard } from "@/app/(app)/opportunities/opportunity-card";
import { opportunityDisplayName } from "@/lib/opportunity-display";
import { getEffectiveScheduling } from "@/lib/services/settings";
import { sendDaysLabel, SEND_TIME_EQUATION } from "@/lib/services/scheduling";

export const dynamic = "force-dynamic";

function Spec({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="py-2">
      <div className="text-xs text-muted-foreground mb-0.5">{label}</div>
      {value ? (
        <div className="text-sm leading-relaxed whitespace-pre-wrap">{value}</div>
      ) : (
        <div className="text-sm text-amber-700 dark:text-amber-300">مو مكتوب، وبدونه شغل الذكاء الاصطناعي أضعف. كمله من «تعديل».</div>
      )}
    </div>
  );
}

export default async function CampaignDetail({ params, searchParams }: { params: { id: string }; searchParams: { tab?: string } }) {
  const tab = resolveTab(searchParams.tab, ["performance", "messages", "settings"], "performance");
  const [c, metrics, signature, briefing, rounds, landingLinked, landingLinkable, briefingBounds, scheduled, deleteImpact] = await Promise.all([
    getCampaignDetails(params.id),
    getCampaignMetrics(params.id),
    getEmailSignature(),
    getLatestBriefing(params.id),
    getRoundsSummary({ campaignId: params.id }),
    listLandingByCampaign(params.id),
    listLinkableLandingPages(),
    getBriefingBounds(),
    getScheduledSends({ campaignId: params.id }),
    getCampaignDeleteImpact(params.id).catch(() => null),
  ]);
  if (!c) notFound();

  // Build the unified "campaign contacts" rows: one per opportunity — status, round and
  // the funnel (sent/opened/replied) + the next scheduled send.
  const nextByOpp = new Map<string, (typeof scheduled)[number]>();
  for (const s of scheduled) {
    const cur = nextByOpp.get(s.opportunityId);
    if (!cur || new Date(s.dueAt).getTime() < new Date(cur.dueAt).getTime()) nextByOpp.set(s.opportunityId, s);
  }
  const contactRows: ContactRow[] = c.opportunities.map((o) => {
    const em = ((o as any).emails as { status: string; direction: string }[] | undefined) ?? [];
    const out = em.filter((e) => e.direction === "Outbound");
    const nx = nextByOpp.get(o.id);
    return {
      opportunityId: o.id,
      opportunityName: opportunityDisplayName(o as any),
      companyId: o.companyId ?? null,
      companyName: o.company?.nameAr || o.company?.nameEn || "—",
      status: o.status,
      round: roundForDate(o.createdAt, briefingBounds),
      sent: out.filter((e) => ["Sent", "Delivered", "Opened", "Clicked"].includes(e.status)).length,
      opened: out.filter((e) => ["Opened", "Clicked"].includes(e.status)).length,
      replied: em.filter((e) => isHumanReplyEmail(e as any)).length,
      hasEmail: !!((o.company as any)?.email || (o.company as any)?.salesEmail || (o.company as any)?.procurementEmail || (o.company as any)?.adminEmail),
      next: nx ? { dueAt: nx.dueAt, seqLabel: nx.seqLabel, overdue: nx.overdue, paused: !!(nx.held || nx.stop) } : null,
    };
  });

  const draftsPending = metrics.emailsByStatus
    .filter((e) => ["Draft", "Approved"].includes(e.status))
    .reduce((s, e) => s + e.count, 0);
  const repliedStage = metrics.oppStages.find((s) => s.key === "replied")?.count ?? 0;
  const paused = isCampaignSendingPaused(c);
  const eff = await getEffectiveScheduling(c as any);
  const srcLabel = (k: keyof typeof eff.sources) => (eff.sources[k] === "custom" ? "مخصص" : "يرث العام");
  const pendingSteps = paused ? await countPendingJourney(c.id) : 0;

  const j = (c.journey && typeof c.journey === "object" ? (c.journey as any) : {}) as { enabled?: boolean; steps?: any[] };
  const steps = Array.isArray(j.steps) ? j.steps : [];

  // ── الأداء: funnel, journey-step analytics, won deals, opportunities, companies, run history
  const performanceTab = (
    <div className="space-y-5">
      {/* Message funnel strip (owner touch 2026-12-31): one definition,
          conversion % between consecutive steps. */}
      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>قمع الرسائل</CardTitle></CardHeader>
        <CardContent>
          <ol className="flex flex-wrap items-stretch gap-1.5" aria-label="قمع رسائل الحملة">
            {funnelSteps(metrics.funnel.map((f) => f.count)).map((step, i) => (
              <li key={metrics.funnel[i].key} className="flex min-w-24 flex-1 flex-col items-center rounded-[16px] border border-border bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3 text-center">
                <span className="text-lg font-extrabold tabular-nums">{step.count}</span>
                <span className="text-xs font-bold text-muted-foreground">{metrics.funnel[i].label}</span>
                {step.conversionPct != null ? <span className="mt-0.5 text-xs font-bold tabular-nums text-primary">{step.conversionPct}% من اللي قبلها</span> : null}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      {/* Executive briefing + this campaign's rounds breakdown */}
      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />ملخص اليوم وجولات هذه الحملة</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <RoundsBreakdown summary={rounds} />
          {briefing ? (
            <div className="rounded-[22px] border border-primary/15 bg-primary/5 p-3">
              <h3 className="mb-1 text-sm font-semibold">{briefing.title}</h3>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground line-clamp-4">{briefing.content}</p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">ما فيه ملخص خاص بهالحملة للحين، والملخصات العامة تلقاها في الرئيسية. التفصيل اللي فوق عن جولات هالحملة بس.</p>
          )}
        </CardContent>
      </Card>

      {/* Mission control: one row per company — status, funnel, next send */}
      <Card className="rounded-[22px] shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Users className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />جهات الحملة</CardTitle>
          <CardDescription>مين وصلته رسالة، ومين بتوصله، ووش صار.{sliceLabel(contactRows.length, c._count.opportunities) ? ` (${sliceLabel(contactRows.length, c._count.opportunities)})` : ""}</CardDescription>
        </CardHeader>
        <CardContent>
          <CampaignContactsTable rows={contactRows} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="rounded-[22px] shadow-sm lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />فرص الحملة حسب المرحلة</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {metrics.oppStages.map((s, i) => {
                const first = Math.max(1, metrics.oppStages[0].count);
                return (
                  <Link key={s.key} href={s.href} className="flex min-h-11 items-center gap-2.5 rounded-lg px-1 hover:bg-[#046077]/[0.06]" title="افتح فرص هذي المرحلة في الحملة">
                    <span className="w-24 text-xs text-muted-foreground shrink-0">{s.label}</span>
                    <div className="flex-1 h-4 rounded bg-muted overflow-hidden">
                      <div className="h-full rounded bg-primary" style={{ width: `${s.count === 0 ? 0 : Math.max(2, (s.count / first) * 100)}%`, opacity: 1 - i * 0.14 }} />
                    </div>
                    <span className="w-6 text-xs tabular-nums text-left">{s.count}</span>
                  </Link>
                );
              })}
            </div>
            {metrics.emailsByStatus.length ? (
              <div className="mt-4 pt-3 border-t border-border flex flex-wrap gap-1.5">
                {metrics.emailsByStatus.map((e) => (
                  <span key={e.status} className="inline-flex items-center gap-1.5">
                    <EmailStatusBadge status={e.status} />
                    <span className="text-xs text-muted-foreground tabular-nums">{e.count}</span>
                  </span>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="rounded-[22px] shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />سجل التشغيل</CardTitle></CardHeader>
          <CardContent>
            {metrics.tasks.length ? (
              <ul className="space-y-2.5">
                {metrics.tasks.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tasks/${t.id}`} className="flex items-start gap-2 -mx-2 px-2 py-1.5 rounded-lg hover:bg-[#046077]/[0.06] transition-colors">
                      {t.status === "Completed" ? <CheckCircle2 className="size-4 mt-0.5 text-emerald-500 shrink-0" />
                        : t.status === "Failed" ? <XCircle className="size-4 mt-0.5 text-destructive shrink-0" />
                        : <Clock className="size-4 mt-0.5 text-amber-500 shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs leading-snug line-clamp-2">{t.instructions}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <TaskStatusBadge status={t.status} />
                          <span className="text-xs text-muted-foreground">{timeAgo(t.createdAt)}</span>
                          {t._count.logs ? <span className="text-xs text-muted-foreground">· {t._count.logs} عملية</span> : null}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground leading-relaxed">ما فيه جولات للحين. اطلب من الذكاء الاصطناعي شغل على هالحملة، وكل جولة ونتيجتها تظهر هنا.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {steps.length ? (
        <Card className="rounded-[22px] shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />نتائج خطوات المتابعة</CardTitle></CardHeader>
          <CardContent><JourneyAnalytics campaignId={c.id} /><AbResultsPanel campaignId={c.id} /></CardContent>
        </Card>
      ) : null}

      {metrics.wonDeals.length ? (
        <Card className="rounded-[22px] shadow-sm">
          <CardHeader className="flex-row items-center justify-between border-b border-border/60">
            <CardTitle className="flex items-center gap-2"><Trophy className="size-4 text-emerald-500" />صفقات الحملة الرابحة</CardTitle>
            <span className="text-sm font-bold tabular-nums">{Math.round(metrics.wonValue).toLocaleString("en")} ر.س<span className="text-xs font-normal text-muted-foreground"> قيمة سنوية</span></span>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            <ul className="divide-y divide-border/60">
              {metrics.wonDeals.map((d, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"><Trophy className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{opportunityDisplayName({ need: d.need })}</div>
                    <div className="truncate text-[13px] text-muted-foreground">{d.company}{d.contract === "monthly" ? " · شهري" : d.contract === "yearly" ? " · سنوي" : d.contract === "one_time" ? " · مرة واحدة" : ""}</div>
                  </div>
                  <div className="shrink-0 text-left">
                    <div className="text-sm font-extrabold tabular-nums">{Math.round(d.valueSar).toLocaleString("en")} ر.س</div>
                    {d.at ? <div className="text-xs text-muted-foreground">{formatDate(d.at)}</div> : null}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="rounded-[22px] shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />فرص الحملة{sliceLabel(c.opportunities.length, c._count.opportunities) ? <span className="text-xs font-medium text-muted-foreground">{sliceLabel(c.opportunities.length, c._count.opportunities)}</span> : null}</CardTitle></CardHeader>
          <CardContent>
            {c.opportunities.length ? (
              <div className="max-h-[30rem] space-y-2 overflow-y-auto pe-1">
                {c.opportunities.map((o) => {
                  const oEmails = ((o as any).emails as { status: string; direction: string }[] | undefined) ?? [];
                  const sentN = oEmails.filter((e) => e.direction === "Outbound" && ["Sent", "Delivered", "Opened", "Clicked"].includes(e.status)).length;
                  const inflightN = oEmails.filter((e) => e.direction === "Outbound" && ["Draft", "Approved", "Queued"].includes(e.status)).length;
                  return (
                    <OpportunityCard
                      key={o.id}
                      o={o as any}
                      meta={[`أُرسل ${sentN}`, inflightN ? `قيد الإرسال ${inflightN}` : undefined].filter(Boolean)}
                      nextStep={o.nextAction ? <>{o.nextAction}</> : undefined}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground leading-relaxed">
                ما فيه فرص للحين. خلي الذكاء الاصطناعي يبحث لهذي الحملة وتبدأ النتائج تظهر.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-[22px] shadow-sm">
          <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />العملاء المحتملون المرتبطون{sliceLabel(c.companies.length, c._count.companies) ? <span className="text-xs font-medium text-muted-foreground">{sliceLabel(c.companies.length, c._count.companies)}</span> : null}</CardTitle></CardHeader>
          <CardContent>
            {c.companies.length ? (
              <div className="max-h-[30rem] space-y-2 overflow-y-auto pe-1">
                {c.companies.map((co) => (
                  <EntityCard
                    key={co.id}
                    href={`/targeting/${co.id}`}
                    ariaLabel={`فتح ملف العميل المحتمل: ${co.nameAr || co.nameEn}`}
                    title={co.nameAr || co.nameEn}
                    badge={<FitBadge rating={co.fitRating} />}
                    context={[co.sector, co.city].filter(Boolean).join(" · ") || undefined}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">ما فيه عملاء محتملون مرتبطون للحين.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );

  // ── الرسائل: every message of this campaign (sent / in-flight / scheduled, with tracking)
  const messagesTab = (
    <Card className="rounded-[22px] shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Send className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />رسائل الحملة</CardTitle>
      </CardHeader>
      <CardContent>
        <EmailJourneyPanel campaignId={c.id} signature={signature} />
      </CardContent>
    </Card>
  );

  // ── الإعدادات: mode + sending config, run path, journey setup, default assets, AI brief
  const settingsTab = (
    <div className="space-y-5">
      <div className="rounded-[22px] border border-border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-bold"><Clock className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />إعدادات الإرسال</span>
          <Link href={`/campaigns/${c.id}/edit`} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary hover:underline"><Pencil className="size-4" />تعديل الإعدادات</Link>
        </div>
        <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["من يقرر إن الرسالة تطلع", campaignModeLabel[c.mode], ""],
            ["نافذة الإرسال", `${eff.windowStart} – ${eff.windowEnd}`, srcLabel("windowStart")],
            ["أيام الإرسال", sendDaysLabel(eff.sendDays), srcLabel("sendDays")],
            ["الحد اليومي لهالحملة", `${eff.campaignDailyLimit} رسالة/يوم`, srcLabel("campaignDailyLimit")],
            ["أقصى ما تطلعه فعلياً باليوم", `${Math.min(eff.campaignDailyLimit, eff.globalDailyLimit)} رسالة/يوم`, eff.globalDailyLimit < eff.campaignDailyLimit ? `مجموع كل الحملات ${eff.globalDailyLimit} هو الأصغر` : "الأصغر بين حد الحملة ومجموع كل الحملات"],
            ["الحد الساعي", eff.campaignHourlyLimit ? `${eff.campaignHourlyLimit} رسالة/ساعة` : "بدون حد", srcLabel("campaignHourlyLimit")],
            ["العملاء المحتملون في كل جولة بحث", `${c.companiesPerRun} عميل محتمل`, "بحث، مو حد إرسال"],
            ["الانتظار لنفس العميل المحتمل", `${eff.cooldownHours} ساعة`, srcLabel("cooldownHours")],
            ["التباعد الآلي", `${eff.spacingMinutes} دقائق`, srcLabel("spacingMinutes")],
            ["الإرسال", c.sendingPaused ? "متوقف مؤقتاً" : "مفعّل", ""],
            ["المتابعة", c.followupEnabled ? "مفعّلة" : "متوقفة", ""],
          ].map(([label, value, src]) => (
            <div key={label} className="flex items-baseline justify-between gap-3 border-b border-border/50 pb-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-end font-semibold tabular-nums">{value}{src ? <span className="block text-xs font-normal text-muted-foreground">({src})</span> : null}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="rounded-[22px] border border-primary/20 bg-primary/[0.04] px-4 py-3 text-[13px] leading-relaxed">
        <b>متى تطلع الرسالة:</b> {SEND_TIME_EQUATION}
      </p>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Globe className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />صفحات العرض</CardTitle>
          <CardDescription>اربط صفحة هبوط بهالحملة عشان يروح رابطها مع الرسائل وتشوف زياراتها.</CardDescription>
        </CardHeader>
        <CardContent>
          <CampaignLandingPages campaignId={c.id} linked={landingLinked.map((p) => ({ id: p.id, title: p.title, slug: p.slug, status: p.status, views: p.views }))} linkable={landingLinkable} />
        </CardContent>
      </Card>

      {c.mode === "ResearchOnly" ? (
        <div className="rounded-[16px] border border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground leading-relaxed">
          اختيارك في هذي الحملة «بحث بس، بدون رسائل»: نجمع العملاء المحتملين ونجهز الفرص بس. ما نكتب رسائل، وما نرسل شيء.
        </div>
      ) : null}
      {c.mode === "ManualApproval" ? (
        <div className="rounded-[16px] border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
          اختيارك في هذي الحملة «أنا أعتمد كل رسالة»: كل رسالة تنتظرك في «يحتاج اعتمادك»، وما تطلع إلا إذا ضغطت اعتماد. بعدها تطلع في وقت الإرسال المحدد. إذا تبغى تغير الاختيار، ادخل تعديل الحملة.
        </div>
      ) : null}
      {c.mode === "RestrictedAutoSend" ? (
        <div className="rounded-[16px] border border-primary/25 bg-primary/5 px-4 py-2.5 text-xs text-foreground/80 leading-relaxed">
          اختيارك في هذي الحملة «الذكاء الاصطناعي يعتمد ويرسل»: يقدر يعتمد الرسالة الأولى ويرسلها بدون ما ينتظرك، وإذا ما رد العميل تطلع المتابعة والرسالة الأخيرة من نفسها في موعدها. الحد اليومي لهذي الحملة {eff.campaignDailyLimit} رسالة، والعناوين الممنوعة أو المكررة ما يُرسل لها.
          <br />
          البحث وكتابة الرسائل يصيران وقت تشغيل الذكاء الاصطناعي. أما المتابعة اللي حان موعدها، فالمنصة ترسلها من نفسها داخل وقت الإرسال المحدد بتوقيت الرياض، وما تطلع رسالة برا هذا الوقت.
        </div>
      ) : null}

      <Card className="rounded-[22px] shadow-sm border-primary/20">
        <CardHeader><CardTitle className="flex items-center gap-2"><PlayCircle className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />خطوات تشغيل الحملة</CardTitle></CardHeader>
        <CardContent>
          <CampaignRunPath
            campaignId={c.id}
            campaignName={c.name}
            minQualification={c.minQualification ?? 50}
            counts={{ companies: c._count.companies, qualified: metrics.oppStages.find((s: { key: string }) => s.key === "qualified")?.count ?? 0, drafts: draftsPending, sent: metrics.sent, replied: repliedStage }}
          />
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="flex items-center gap-2"><Route className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />المتابعات التلقائية</CardTitle>
            <div className="flex items-center gap-1.5">
              <Badge variant={j.enabled ? "success" : "muted"}>{j.enabled ? "مفعّل" : "متوقّف"}</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <details className="mb-3">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-primary hover:bg-[#046077]/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 [&::-webkit-details-marker]:hidden">كيف تشتغل المتابعات التلقائية؟<span aria-hidden className="text-muted-foreground">▾</span></summary>
            <p className="pb-2 text-[13px] leading-relaxed text-muted-foreground">
              كل متابعة تنرسل لسبب واضح: فتحوا الرسالة، ضغطوا الرابط، ما فتحوها، أو ما ردوا. وكل وحدة لها وقت انتظار قبل ما تطلع، وإما تطلع لحالها أو توصلك مسودة تراجعها. الإرسال يمشي على وقت الإرسال والحد اليومي، وإذا طفيت «المتابعة» من إعدادات الحملة وقفت كلها. وإذا رد العميل أو ارتدت رسالته، توقف المتابعة من نفسها.
            </p>
          </details>
          <JourneyEditor
            campaignId={c.id}
            initialEnabled={!!j.enabled}
            initialSteps={steps}
            isAutoSendCampaign={c.mode === "RestrictedAutoSend"}
          />
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Paperclip className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />مرفقات تروح مع كل رسالة</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
            تروح تلقائياً مع كل رسالة في هذي الحملة. كل مسودة تقدر تضيف مرفقاتها الخاصة فوقها، أو تلغي الوراثة.
          </p>
          <CampaignAssetsEditor
            campaignId={c.id}
            media={Array.isArray(c.defaultMedia) ? (c.defaultMedia as any) : []}
            attachments={Array.isArray(c.defaultAttachments) ? (c.defaultAttachments as any) : []}
          />
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />التعليمات اللي يقرأها الذكاء الاصطناعي</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border/60">
          <Spec label="المنتج/الخدمة" value={c.product} />
          <Spec label="العملاء المحتملون المستهدفون" value={c.targetDescription} />
          <Spec label="السوق الجغرافي" value={c.geoMarket} />
          <Spec label="معايير الاستهداف" value={c.targetingCriteria} />
          <Spec label="مؤشرات الاحتياج" value={c.needSignals} />
          <Spec label="معايير الاستبعاد" value={c.exclusionCriteria} />
          <Spec label="مصادر البحث المفضلة" value={c.preferredSources} />
          <Spec label="نهج صياغة رسائل هذه الحملة" value={c.extraInstructions} />
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="animate-in">
      <Link href="/campaigns" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowRight className="size-4" />
        عودة إلى الحملات
      </Link>

      {/* Entity header: campaign, its state, one primary action */}
      <div className="mb-5 rounded-[22px] border border-border bg-card bg-gradient-to-l from-[#046077]/[0.07] to-transparent p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-3.5">
          <span className="flex size-12 shrink-0 items-center justify-center text-[#046077]">
            <Megaphone className="size-7" strokeWidth={1.7} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">{c.name}</h1>
              <CampaignStatusBadge status={c.status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              أولوية {priorityLabel[c.priority] ?? c.priority} · {campaignModeLabel[c.mode]}
            </p>
            {c.objective ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{c.objective}</p> : null}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
          <CampaignToggle id={c.id} status={c.status} />
          <Button asChild variant="outline">
            <Link href={`/opportunities?campaignId=${c.id}`}><Target className="size-4" />فرص الحملة</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/campaigns/${c.id}/edit`}><Pencil className="size-4" />تعديل</Link>
          </Button>
          <span className="ms-auto flex items-center gap-2"><ArchiveCampaign id={c.id} status={c.status} /><DeleteCampaign id={c.id} impact={deleteImpact} /></span>
        </div>
      </div>

      <LiveStatusPanel campaignId={c.id} />

      {paused ? (
        <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-[16px] border border-amber-500/30 bg-gradient-to-l from-amber-500/[0.09] to-transparent px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          <PauseCircle className="size-5 shrink-0" />
          <span className="font-semibold">الحملة موقوفة</span>
          {c.pausedAt ? <span>منذ {formatDateTime(c.pausedAt)}</span> : null}
          {c.pausedBy ? <span className="text-amber-700/80 dark:text-amber-400/80" dir="ltr">· {c.pausedBy}</span> : null}
          <span className="font-semibold tabular-nums">· {pendingSteps} عمل مجمّد</span>
          <span className="text-amber-700/80 dark:text-amber-400/80">— لا تُرسل أي رسالة حتى الاستئناف، والمجمّد يُعاد جدولته من لحظة الاستئناف داخل نافذة الإرسال وبالحد اليومي.</span>
          <span className="ms-auto">
            <ResumePreviewButton campaignId={c.id} mode={c.status !== "Active" ? "status" : "sending"} />
          </span>
        </div>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="العملاء المحتملون" value={c._count.companies} icon={<Building2 className="size-4" />} />
        <StatCard label="الفرص" value={c._count.opportunities} icon={<Target className="size-4" />} tone="primary" hint={`قيمة المفتوحة ${Math.round(metrics.pipelineValue).toLocaleString("en")} ر.س`} />
        <StatCard label="رسائل مُرسلة" value={metrics.sent} icon={<Mail className="size-4" />} />
        <StatCard label="نسبة الرد" value={`${metrics.replyRate}%`} icon={<TrendingUp className="size-4" />} tone="success" hint={`${metrics.winRate}% فوز من كل فرص الحملة`} />
      </div>

      {/* URL tabs (Wave 3): ?tab=performance|messages|settings, only the
          active panel renders, deep links land on the right tab. */}
      <UrlTabs
        basePath={`/campaigns/${c.id}`}
        active={tab}
        tabs={[
          { key: "performance", label: "الأداء", icon: <BarChart3 className="size-4" /> },
          { key: "messages", label: "رسائل الحملة", icon: <Send className="size-4" /> },
          { key: "settings", label: "إعدادات الحملة", icon: <SlidersHorizontal className="size-4" /> },
        ]}
      />
      {tab === "performance" ? performanceTab : tab === "messages" ? messagesTab : settingsTab}
    </div>
  );
}
