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
import { QuickTask } from "@/components/quick-task";
import { OpportunityStatusBadge, PriorityBadge } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import {
  getDashboardStats,
  getPriorityOpportunities,
  getRecentOperations,
} from "@/lib/services/stats";
import { getLatestBriefing } from "@/lib/services/briefings";
import { getActiveCampaigns } from "@/lib/services/campaigns";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [stats, briefing, priority, ops, campaigns] = await Promise.all([
    getDashboardStats(),
    getLatestBriefing(),
    getPriorityOpportunities(6),
    getRecentOperations(10),
    getActiveCampaigns(),
  ]);

  return (
    <div>
      <PageHeader
        icon={<LayoutDashboard className="size-5" />}
        title="مركز القيادة"
        description="نظرة حية على الاستهداف والتسويق وتطوير الأعمال. كل الأرقام من قاعدة البيانات الفعلية."
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-6">
        <StatCard label="الشركات المكتشفة" value={stats.companies} icon={<Building2 className="size-4" />} />
        <StatCard label="الفرص المؤهلة" value={stats.qualifiedOpportunities} icon={<Target className="size-4" />} tone="primary" />
        <StatCard label="اكتشافات اليوم" value={stats.discoveredToday} icon={<Activity className="size-4" />} />
        <StatCard label="الحملات النشطة" value={stats.activeCampaigns} icon={<Megaphone className="size-4" />} />
        <StatCard label="مسودات ومعتمدة" value={stats.drafts} icon={<FileText className="size-4" />} />
        <StatCard label="رسائل مُرسلة" value={stats.sentTotal} icon={<Mail className="size-4" />} />
        <StatCard label="ردود واردة" value={stats.repliesReceived} icon={<Inbox className="size-4" />} tone="success" />
        <StatCard label="مهام معلقة" value={stats.pendingTasks} icon={<ListChecks className="size-4" />} tone="warning" />
        <StatCard label="متابعات مستحقة" value={stats.followupsDue} icon={<CalendarClock className="size-4" />} tone="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Quick assign */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                تكليف سريع لـ Claude
              </CardTitle>
            </CardHeader>
            <CardContent>
              <QuickTask campaigns={campaigns.map((c) => ({ id: c.id, name: c.name }))} />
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
              {briefing ? (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">{briefing.title}</h3>
                    <span className="text-xs text-muted-foreground">{formatDateTime(briefing.createdAt)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {briefing.content}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  لم يكتب Claude إحاطة بعد. ستظهر هنا أحدث إحاطة تنفيذية ينشرها عبر MCP بعد كل جولة عمل.
                </p>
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
                      href={`/targeting/${o.companyId}`}
                      className="flex items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{o.company?.nameAr || o.company?.nameEn}</div>
                        <div className="text-xs text-muted-foreground truncate">{o.need}</div>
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

        {/* Recent real operations */}
        <div className="space-y-5">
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
                        <div className="text-[11px] text-muted-foreground">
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
