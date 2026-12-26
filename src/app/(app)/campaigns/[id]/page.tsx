import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Pencil, Building2, Target, Mail, TrendingUp, History, CheckCircle2, XCircle, Clock, PlayCircle, Paperclip, Route, Send, BarChart3, Trophy, Megaphone, SlidersHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/stat-card";
import {
  PriorityBadge,
  OpportunityStatusBadge,
  TaskStatusBadge,
  EmailStatusBadge,
  FitBadge,
  campaignModeLabel,
  campaignStatusLabel,
  priorityLabel,
} from "@/lib/labels";
import { timeAgo, formatDate } from "@/lib/utils";
import { getCampaignDetails, getCampaignMetrics } from "@/lib/services/campaigns";
import { CampaignToggle, DeleteCampaign } from "../campaign-actions";
import { ResumePreviewButton } from "../resume-preview";
import { CampaignRunPath } from "./run-path";
import { CampaignAssetsEditor } from "./assets-editor";
import { JourneyEditor } from "./journey-editor";
import { getEmailSignature } from "@/lib/services/settings";
import { EmailJourneyPanel } from "@/components/outreach/email-journey-panel";
import { JourneyAnalytics } from "@/components/outreach/journey-analytics";
import { UrlTabs, resolveTab } from "@/components/ui/url-tabs";
import { isCampaignSendingPaused, countPendingJourney } from "@/lib/services/journey";
import { getLatestBriefing, getRoundsSummary, getBriefingBounds, roundForDate } from "@/lib/services/briefings";
import { RoundsBreakdown } from "@/components/rounds-breakdown";
import { OpportunityContext } from "@/components/opportunity-context";
import { listLandingByCampaign, listLinkableLandingPages } from "@/lib/services/landing-pages";
import { CampaignLandingPages } from "./campaign-landing";
import { getScheduledSends } from "@/lib/services/outreach-journey";
import { CampaignContactsTable, type ContactRow } from "./contacts-table";
import { Globe, Users } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { PauseCircle } from "lucide-react";
import { LiveStatusPanel } from "@/components/outreach/live-status-panel";
import { sliceLabel } from "@/lib/metrics";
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
        <div className="text-sm text-amber-700 dark:text-amber-300">غير مكتوب — Claude يشتغل بدونه أضعف. أكمله من «تعديل».</div>
      )}
    </div>
  );
}

export default async function CampaignDetail({ params, searchParams }: { params: { id: string }; searchParams: { tab?: string } }) {
  const tab = resolveTab(searchParams.tab, ["performance", "messages", "settings"], "performance");
  const [c, metrics, signature, briefing, rounds, landingLinked, landingLinkable, briefingBounds, scheduled] = await Promise.all([
    getCampaignDetails(params.id),
    getCampaignMetrics(params.id),
    getEmailSignature(),
    getLatestBriefing(params.id),
    getRoundsSummary({ campaignId: params.id }),
    listLandingByCampaign(params.id),
    listLinkableLandingPages(),
    getBriefingBounds(),
    getScheduledSends({ campaignId: params.id }),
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
      companyId: o.companyId ?? null,
      companyName: o.company?.nameAr || o.company?.nameEn || "—",
      status: o.status,
      round: roundForDate(o.createdAt, briefingBounds),
      sent: out.filter((e) => ["Sent", "Delivered", "Opened", "Clicked"].includes(e.status)).length,
      opened: out.filter((e) => ["Opened", "Clicked"].includes(e.status)).length,
      replied: em.filter((e) => e.direction === "Inbound").length,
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
      {/* Executive briefing + this campaign's rounds breakdown */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-4 text-primary" />الإحاطة التنفيذية وجولات هذه الحملة</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <RoundsBreakdown summary={rounds} />
          {briefing ? (
            <div className="rounded-xl border border-primary/15 bg-primary/5 p-3">
              <h3 className="mb-1 text-sm font-semibold">{briefing.title}</h3>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground line-clamp-4">{briefing.content}</p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">لا إحاطة خاصة بهذه الحملة بعد (الإحاطات العامة تظهر في مركز القيادة). البريك‑داون أعلاه يخصّ جولات هذه الحملة.</p>
          )}
        </CardContent>
      </Card>

      {/* Mission control: one row per company — status, funnel, next send */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Users className="size-4 text-primary" />جهات الحملة<span className="rounded-full bg-primary/10 px-2 text-xs font-bold text-primary tabular-nums">{c._count.opportunities}</span></CardTitle>
          <CardDescription>مَن أُرسل له ومَن سيُرسل له ونتيجته — في شاشة واحدة.{sliceLabel(contactRows.length, c._count.opportunities) ? ` (${sliceLabel(contactRows.length, c._count.opportunities)})` : ""}</CardDescription>
        </CardHeader>
        <CardContent>
          <CampaignContactsTable rows={contactRows} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="size-4 text-primary" />قمع الحملة</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {metrics.oppStages.map((s, i) => {
                const first = Math.max(1, metrics.oppStages[0].count);
                return (
                  <Link key={s.key} href={s.href} className="flex min-h-11 items-center gap-2.5 rounded-lg px-1 hover:bg-accent/50" title="افتح قائمة هذه المرحلة في الحملة — نفس الرقم">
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

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-4 text-primary" />سجل التشغيل <span className="text-xs font-medium text-muted-foreground">(آخر {metrics.tasks.length})</span></CardTitle></CardHeader>
          <CardContent>
            {metrics.tasks.length ? (
              <ul className="space-y-2.5">
                {metrics.tasks.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tasks/${t.id}`} className="flex items-start gap-2 -mx-2 px-2 py-1.5 rounded-lg hover:bg-accent transition-colors">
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
              <p className="text-sm text-muted-foreground leading-relaxed">لا جولات تشغيل بعد. كلّف Claude بمهمة مرتبطة بهذه الحملة لتظهر هنا كل جولة بنتيجتها.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {steps.length ? (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="size-4 text-primary" />أداء خطوات المسار</CardTitle></CardHeader>
          <CardContent><JourneyAnalytics campaignId={c.id} /></CardContent>
        </Card>
      ) : null}

      {metrics.wonDeals.length ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between border-b border-border/60">
            <CardTitle className="flex items-center gap-2"><Trophy className="size-4 text-emerald-500" />صفقات الحملة المكسوبة</CardTitle>
            <span className="text-sm font-bold tabular-nums">{Math.round(metrics.wonValue).toLocaleString("en")} ر.س<span className="text-xs font-normal text-muted-foreground"> قيمة سنوية</span></span>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            <ul className="divide-y divide-border/60">
              {metrics.wonDeals.map((d, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"><Trophy className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{d.company}</div>
                    <div className="truncate text-xs text-muted-foreground">{d.need}{d.contract === "monthly" ? " · شهري" : d.contract === "yearly" ? " · سنوي" : d.contract === "one_time" ? " · مرة واحدة" : ""}</div>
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
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-4 text-primary" />الفرص الناتجة<span className="rounded-full bg-primary/10 px-2 text-xs font-bold text-primary tabular-nums">{c._count.opportunities}</span>{sliceLabel(c.opportunities.length, c._count.opportunities) ? <span className="text-xs font-medium text-muted-foreground">{sliceLabel(c.opportunities.length, c._count.opportunities)}</span> : null}</CardTitle></CardHeader>
          <CardContent>
            {c.opportunities.length ? (
              <div className="max-h-[30rem] divide-y divide-border overflow-y-auto pe-1">
                {c.opportunities.map((o) => {
                  const oEmails = ((o as any).emails as { status: string; direction: string }[] | undefined) ?? [];
                  const sentN = oEmails.filter((e) => e.direction === "Outbound" && ["Sent", "Delivered", "Opened", "Clicked"].includes(e.status)).length;
                  const inflightN = oEmails.filter((e) => e.direction === "Outbound" && ["Draft", "Approved", "Queued"].includes(e.status)).length;
                  return (
                  <Link key={o.id} href={`/opportunities/${o.id}`} className="flex items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors">
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{o.company?.nameAr || o.company?.nameEn}</div>
                      <div className="text-xs text-muted-foreground truncate">{o.need}</div>
                      <div className="mt-1">
                        <OpportunityContext
                          compact
                          createdAt={o.createdAt}
                          round={roundForDate(o.createdAt, briefingBounds)}
                          source={(o.company as any)?.discoverySource || null}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="hidden sm:flex flex-col items-end gap-0.5 text-xs leading-none">
                        <span className="inline-flex items-center gap-1"><Send className="size-3 text-primary" /><b className="tabular-nums">{sentN}</b><span className="text-muted-foreground">مُرسل</span></span>
                        <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300"><Clock className="size-3" /><b className="tabular-nums">{inflightN}</b><span className="text-muted-foreground">قيد الإرسال</span></span>
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">{o.qualificationScore}٪</span>
                      <PriorityBadge priority={o.priority} />
                      <OpportunityStatusBadge status={o.status} />
                    </div>
                  </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground leading-relaxed">
                لا توجد فرص بعد. كلّف Claude بمهمة بحث مرتبطة بهذه الحملة لتبدأ النتائج بالظهور.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="size-4 text-primary" />الشركات المرتبطة<span className="rounded-full bg-primary/10 px-2 text-xs font-bold text-primary tabular-nums">{c._count.companies}</span>{sliceLabel(c.companies.length, c._count.companies) ? <span className="text-xs font-medium text-muted-foreground">{sliceLabel(c.companies.length, c._count.companies)}</span> : null}</CardTitle></CardHeader>
          <CardContent>
            {c.companies.length ? (
              <div className="max-h-[30rem] divide-y divide-border overflow-y-auto pe-1">
                {c.companies.map((co) => (
                  <Link key={co.id} href={`/targeting/${co.id}`} className="flex items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{co.nameAr || co.nameEn}</div>
                      <div className="text-xs text-muted-foreground truncate">{[co.sector, co.city].filter(Boolean).join(" · ")}</div>
                    </div>
                    <FitBadge rating={co.fitRating} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">لا توجد شركات مرتبطة بعد.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );

  // ── الرسائل: every message of this campaign (sent / in-flight / scheduled, with tracking)
  const messagesTab = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Send className="size-4 text-primary" />رسائل الحملة</CardTitle>
      </CardHeader>
      <CardContent>
        <EmailJourneyPanel campaignId={c.id} signature={signature} />
      </CardContent>
    </Card>
  );

  // ── الإعدادات: mode + sending config, run path, journey setup, default assets, Claude brief
  const settingsTab = (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-card card-elev p-4 text-sm">
        <span className="font-semibold flex items-center gap-2"><Clock className="size-4 text-primary" />إعدادات الإرسال</span>
        <span className="text-muted-foreground">من يعتمد الإرسال: <span className="text-foreground font-medium">{campaignModeLabel[c.mode]}</span></span>
        <span className="text-muted-foreground">نافذة الإرسال: <span className="text-foreground font-medium tabular-nums" dir="ltr">{eff.windowStart} – {eff.windowEnd}</span> ({srcLabel("windowStart")})</span>
        <span className="text-muted-foreground">أيام الإرسال: <span className="text-foreground font-medium">{sendDaysLabel(eff.sendDays)}</span> ({srcLabel("sendDays")})</span>
        <span className="text-muted-foreground">الحد اليومي للإرسال: <span className="text-foreground font-medium tabular-nums">{eff.campaignDailyLimit} رسالة/يوم</span> ({srcLabel("campaignDailyLimit")})</span>
        <span className="text-muted-foreground">شركات البحث/جولة: <span className="text-foreground font-medium tabular-nums">{c.companiesPerRun} شركة</span> (بحث Claude، مو حد إرسال)</span>
        <span className="text-muted-foreground">الحد الساعي: <span className="text-foreground font-medium tabular-nums">{eff.campaignHourlyLimit || "بدون"}</span> ({srcLabel("campaignHourlyLimit")})</span>
        <span className="text-muted-foreground">التهدئة: <span className="text-foreground font-medium tabular-nums">{eff.cooldownHours} ساعة</span> ({srcLabel("cooldownHours")})</span>
        <span className="text-muted-foreground">التباعد الآلي: <span className="text-foreground font-medium tabular-nums">{eff.spacingMinutes} دقائق</span> ({srcLabel("spacingMinutes")})</span>
        <span className="text-muted-foreground">الإرسال: <span className={c.sendingPaused ? "text-destructive font-medium" : "text-emerald-700 dark:text-emerald-300 font-medium"}>{c.sendingPaused ? "متوقف مؤقتاً" : "مفعّل"}</span></span>
        <span className="text-muted-foreground">المتابعة: <span className="text-foreground font-medium">{c.followupEnabled ? "مفعّلة" : "متوقفة"}</span></span>
        <Link href={`/campaigns/${c.id}/edit`} className="text-xs text-primary hover:underline mr-auto inline-flex items-center gap-1"><Pencil className="size-3.5" />تعديل الإعدادات</Link>
      </div>

      <p className="rounded-xl border border-primary/20 bg-primary/[0.04] px-4 py-3 text-[13px] leading-relaxed">
        <b>معادلة موعد الإرسال:</b> {SEND_TIME_EQUATION}
      </p>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Globe className="size-4 text-primary" />صفحات الهبوط</CardTitle>
          <CardDescription>اربط صفحة هبوط بهذه الحملة لإرفاق رابطها في المراسلات ورصد زياراتها.</CardDescription>
        </CardHeader>
        <CardContent>
          <CampaignLandingPages campaignId={c.id} linked={landingLinked.map((p) => ({ id: p.id, title: p.title, slug: p.slug, status: p.status, views: p.views }))} linkable={landingLinkable} />
        </CardContent>
      </Card>

      {c.mode === "ResearchOnly" ? (
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground leading-relaxed">
          الوضع «بحث فقط»: Claude يكتشف الشركات ويؤهّل الفرص فقط — لا يكتب مسودّات ولا يرسل.
        </div>
      ) : null}
      {c.mode === "ManualApproval" ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
          الوضع «اعتمادك قبل الإرسال»: كل مسودة تنتظرك في تاب «١ · يحتاج اعتمادك»، وبعد اعتمادك ترسل آلياً في نافذة الإرسال وضمن الحد اليومي. لتغييره: تعديل الحملة ← «من يعتمد الإرسال؟».
        </div>
      ) : null}
      {c.mode === "RestrictedAutoSend" ? (
        <div className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-2.5 text-xs text-foreground/80 leading-relaxed">
          الوضع «إرسال آلي مقيّد»: خطوات المتابعة الآلية والختامية ترسل وحدها عند استحقاقها، وClaude يقدر يعتمد ويرسل عبر MCP، والمسودات الأولى تبقى بانتظار اعتمادك أو اعتماد Claude عبر MCP — — <span className="font-medium">مقيّداً</span> بالحد اليومي الفعلي ({eff.campaignDailyLimit}) وفحص الأهلية وقائمة المنع ومنع التكرار والبريد المؤكّد فقط.
          <br />
          ملاحظة: بحث Claude وكتابة المسودات يحدثان عند تشغيله، أما خطوات المتابعة المجدولة فينفّذها <span className="font-medium">مجدول داخلي كل دقيقة على مدار الساعة</span>. ونافذة الإرسال أعلاه <span className="font-medium">مفروضة فعلياً</span> (توقيت الرياض): لا تخرج رسالة خارجها.
        </div>
      ) : null}

      <Card className="border-primary/20">
        <CardHeader><CardTitle className="flex items-center gap-2"><PlayCircle className="size-4 text-primary" />مسار تشغيل الحملة</CardTitle></CardHeader>
        <CardContent>
          <CampaignRunPath
            campaignId={c.id}
            campaignName={c.name}
            minQualification={c.minQualification ?? 50}
            counts={{ companies: c._count.companies, qualified: metrics.oppStages.find((s: { key: string }) => s.key === "qualified")?.count ?? 0, drafts: draftsPending, sent: metrics.sent, replied: repliedStage }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="flex items-center gap-2"><Route className="size-4 text-primary" />المسار الآلي (المتابعات)</CardTitle>
            <div className="flex items-center gap-1.5">
              <Badge variant={j.enabled ? "success" : "muted"}>{j.enabled ? "مفعّل" : "متوقّف"}</Badge>
              <Badge variant="muted">{steps.length} خطوة</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
            خطوات متابعة تُشغَّل بأحداث الرسالة. لكل خطوة محفّز (فتح/نقر/لم تُفتح/لم يُرد) ومهلة قبل الإرسال (فوراً أو بعد دقائق/ساعات/أيام) وإجراء (إرسال آلي أو مسودة للمراجعة) ونصّ. مجدول داخلي ينفّذها كل دقيقة على مدار الساعة بمعزل عن تشغيل Claude، والإرسال نفسه محكوم بنافذة الإرسال والحد اليومي وفترة التهدئة. وإطفاء «المتابعة» في إعدادات الحملة يوقف هذه الخطوات فعلياً. ردّ العميل أو الارتداد يوقف المسار تلقائياً.
          </p>
          <JourneyEditor
            campaignId={c.id}
            initialEnabled={!!j.enabled}
            initialSteps={steps}
            isAutoSendCampaign={c.mode === "RestrictedAutoSend"}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Paperclip className="size-4 text-primary" />مرفقات الحملة الافتراضية</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
            تُرفَق تلقائياً بكل رسالة في هذه الحملة — مثالي للبروشور/الكتالوج مع الإرسال التلقائي، فلا تخرج رسالة ناقصة.
            كل مسودّة يمكنها إضافة مرفقات خاصة بها فوقها، أو إلغاء الوراثة عند الحاجة.
          </p>
          <CampaignAssetsEditor
            campaignId={c.id}
            media={Array.isArray(c.defaultMedia) ? (c.defaultMedia as any) : []}
            attachments={Array.isArray(c.defaultAttachments) ? (c.defaultAttachments as any) : []}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-4 text-primary" />التعليمات التي يقرأها Claude</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border/60">
          <Spec label="المنتج/الخدمة" value={c.product} />
          <Spec label="الشركات المستهدفة" value={c.targetDescription} />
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
      <Link href="/campaigns" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowRight className="size-4" />
        عودة إلى الحملات
      </Link>

      {/* Premium hero */}
      <div className="relative mb-5 overflow-hidden rounded-3xl grad-bg sheen p-6 text-white shadow-pop">
        <span className="pointer-events-none absolute -left-10 -top-16 size-48 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex items-start gap-3.5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <Megaphone className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold leading-tight text-balance">{c.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {[campaignStatusLabel[c.status] ?? c.status, priorityLabel[c.priority] ?? c.priority, campaignModeLabel[c.mode]].map((t, i) => (
                <span key={i} className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/20">{t}</span>
              ))}
            </div>
            {c.objective ? <p className="mt-2.5 max-w-2xl text-[13px] leading-relaxed text-white/85 text-pretty">{c.objective}</p> : null}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <CampaignToggle id={c.id} status={c.status} />
        <Button asChild variant="outline">
          <Link href={`/opportunities?campaignId=${c.id}`}><Target className="size-4" />فرص الحملة</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/campaigns/${c.id}/edit`}><Pencil className="size-4" />تعديل</Link>
        </Button>
        <DeleteCampaign id={c.id} />
      </div>

      <LiveStatusPanel campaignId={c.id} />

      {paused ? (
        <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.07] px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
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

      {/* Always-visible KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <StatCard label="الشركات" value={c._count.companies} icon={<Building2 className="size-4" />} />
        <StatCard label="الفرص" value={c._count.opportunities} icon={<Target className="size-4" />} tone="primary" />
        <StatCard label="رسائل مُرسلة" value={metrics.sent} icon={<Mail className="size-4" />} />
        <StatCard label="نسبة الرد" value={`${metrics.replyRate}٪`} icon={<TrendingUp className="size-4" />} tone="success" hint={`${metrics.winRate}٪ فوز من كل فرص الحملة`} />
        <StatCard label="قيمة الـ pipeline" value={`${Math.round(metrics.pipelineValue).toLocaleString("en")} ر.س`} hint="قيمة تقديرية للفرص المفتوحة" />
        <StatCard label="قيمة مكسوبة" value={`${Math.round(metrics.wonValue).toLocaleString("en")} ر.س`} hint="قيمة تعاقد سنوية" tone="success" />
      </div>

      {/* URL tabs (Wave 3): ?tab=performance|messages|settings, only the
          active panel renders, deep links land on the right tab. */}
      <UrlTabs
        basePath={`/campaigns/${c.id}`}
        active={tab}
        tabs={[
          { key: "performance", label: "الأداء", icon: <BarChart3 className="size-4" />, count: c._count.opportunities },
          { key: "messages", label: "الرسائل", icon: <Send className="size-4" />, count: c._count.emails },
          { key: "settings", label: "الإعدادات", icon: <SlidersHorizontal className="size-4" />, count: steps.length },
        ]}
      />
      {tab === "performance" ? performanceTab : tab === "messages" ? messagesTab : settingsTab}
    </div>
  );
}
