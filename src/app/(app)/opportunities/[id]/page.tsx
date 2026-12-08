import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Target,
  Mail,
  ListChecks,
  Activity as ActivityIcon,
  Sparkles,
  CalendarClock,
  CheckCircle2,
  FileText,
  StickyNote,
  RefreshCw,
  Phone,
  MessageCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CollapsibleCard } from "@/components/ui/collapsible-card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { OpportunityStatusBadge, PriorityBadge, TaskStatusBadge, EmailStatusBadge, OutreachBadge, outreachState, taskStatusLabel } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, timeAgo } from "@/lib/utils";
import { getOpportunity } from "@/lib/services/opportunities";
import { listCampaigns } from "@/lib/services/campaigns";
import { getSettings, getEmailSignature } from "@/lib/services/settings";
import { EditOpportunity, DeleteOpportunity, AddTask, AddNote, LogWhatsappContact, FollowupActions } from "./opportunity-actions";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { outreachTiming, followupRecommendation } from "@/lib/outreach";
import { MessageActions } from "@/app/(app)/messages/message-actions";
import { MessagePreview } from "@/app/(app)/messages/message-preview";
import { renderEmailHtml, effectiveEmailAssets } from "@/lib/services/emails";

export const dynamic = "force-dynamic";

const activityIcon: Record<string, React.ReactNode> = {
  created: <Sparkles className="size-3.5" />,
  status_change: <RefreshCw className="size-3.5" />,
  note: <StickyNote className="size-3.5" />,
  email: <Mail className="size-3.5" />,
  task: <ListChecks className="size-3.5" />,
  update: <RefreshCw className="size-3.5" />,
};

function Detail({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="py-2">
      <div className="text-xs text-muted-foreground mb-0.5">{label}</div>
      <div className="text-sm leading-relaxed whitespace-pre-wrap">{value}</div>
    </div>
  );
}

export default async function OpportunityDetail({ params }: { params: { id: string } }) {
  const [o, campaigns, settings, signature] = await Promise.all([
    getOpportunity(params.id),
    listCampaigns(),
    getSettings(),
    getEmailSignature(),
  ]);
  if (!o) notFound();
  const offerings = (Array.isArray(settings.offerings) ? (settings.offerings as any[]) : []).map((x) => x?.name).filter(Boolean) as string[];

  const evidence = Array.isArray(o.evidence) ? (o.evidence as any[]) : [];

  // Build a merged timeline: activities + emails (correspondence).
  const timeline = [
    ...o.activities.map((a) => ({ at: a.createdAt, type: a.type, summary: a.summary })),
    ...o.emails.map((e) => ({
      at: e.createdAt,
      type: "email",
      summary: `${e.direction === "Inbound" ? "رسالة واردة" : "رسالة صادرة"}: ${e.subject}`,
    })),
  ].sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime());

  return (
    <div>
      <Link href="/opportunities" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowRight className="size-4" />
        عودة إلى الفرص
      </Link>

      <PageHeader
        icon={<Target className="size-5" />}
        title={o.need}
        description={undefined}
        action={
          <div className="flex items-center gap-1">
            <EditOpportunity opp={o} campaigns={campaigns.map((c) => ({ id: c.id, name: c.name }))} offerings={offerings} />
            <DeleteOpportunity id={o.id} />
          </div>
        }
      />

      <div className="flex items-center gap-2 flex-wrap -mt-2 mb-6">
        {o.company ? (
          <Link
            href={`/targeting/${o.companyId}`}
            className="group inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
          >
            <Building2 className="size-3.5" />
            {o.company.nameAr || o.company.nameEn}
            <span className="opacity-60 group-hover:opacity-100">· صفحة الشركة</span>
            <ArrowRight className="size-3 rotate-180 opacity-60 group-hover:-translate-x-0.5 transition-transform" />
          </Link>
        ) : null}
        <PriorityBadge priority={o.priority} />
        <OpportunityStatusBadge status={o.status} />
        <OutreachBadge company={o.company} emails={o.emails} />
        <Badge variant="muted">تأهيل {o.qualificationScore}٪ · ثقة {o.confidence}٪</Badge>
        {o.estimatedValue ? <Badge variant="muted">{o.estimatedValue.toLocaleString("en")} {o.currency}</Badge> : null}
        {o.campaign ? <Badge variant="outline">{o.campaign.name}</Badge> : null}
      </div>

      {(() => {
        const st = outreachState(o.company, o.emails);
        const toEmail =
          o.company?.email || o.company?.salesEmail || o.company?.procurementEmail || o.company?.adminEmail || "";
        const phone = o.company?.whatsapp || o.company?.mobile || o.company?.phone || "";
        const waNumber = o.company?.whatsapp || o.company?.mobile || o.company?.phone || "";
        const companyName = o.company?.nameAr || o.company?.nameEn || "";
        const waText = `مرحباً${companyName ? ` ${companyName}` : ""}، معكم فريق NX Solutions.${o.product ? ` نوفّر ${o.product}.` : ""} هل يناسبكم التعرّف على التفاصيل؟`;
        if (st === "draft" || st === "contacted") {
          const timing = outreachTiming(o.emails);
          const rec = followupRecommendation({ status: o.status, followupAt: o.followupAt, daysSince: timing.daysSince, awaitingReply: timing.awaitingReply });
          const recChip = rec
            ? rec.tone === "cold"
              ? "bg-destructive/15 text-destructive"
              : rec.tone === "due"
                ? "grad-bg text-white"
                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
            : "";
          return (
            <div className="mb-6 rounded-lg border border-border bg-muted/30 px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="text-sm flex items-center gap-2 flex-wrap">
                  <Mail className="size-4 text-primary shrink-0" />
                  {st === "draft"
                    ? "لهذه الفرصة مسودّة بريد — راجِعها واعتمِدها وأرسِلها من المراسلات."
                    : "تم التواصل مع هذه الفرصة."}
                  {timing.awaitingReply ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-[11px]">
                      بانتظار الرد منذ {timing.daysSince} يوم
                    </span>
                  ) : null}
                  {rec ? <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${recChip}`}>{rec.label}</span> : null}
                </div>
                <Link href="/messages" className="text-sm text-primary hover:underline shrink-0">فتح المراسلات ←</Link>
              </div>
              {rec ? <FollowupActions opportunityId={o.id} /> : null}
            </div>
          );
        }
        if (st === "ready") {
          return (
            <div className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3">
              <div className="text-sm flex items-center gap-2 min-w-0">
                <Mail className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">بريد مؤكّد (<span dir="ltr">{toEmail}</span>) ولا مسودّة بعد.</span>
              </div>
              <DraftEditor
                mode="create"
                initial={{ toEmail, companyId: o.companyId, opportunityId: o.id, campaignId: o.campaignId ?? undefined }}
                trigger={<Button size="sm"><Mail className="size-4" />أنشئ مسودّة</Button>}
              />
            </div>
          );
        }
        return (
          <div className="mb-6 flex items-center justify-between gap-3 flex-wrap rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <Phone className="size-4 text-muted-foreground shrink-0" />
                لا يوجد بريد مؤكّد — القناة المتاحة: {phone ? <span dir="ltr">{phone}</span> : "—"}
              </div>
              <div className="text-xs text-muted-foreground">راسِل عبر واتساب مباشرةً من جهازك، أو كلّف Claude بالتحقّق من بريد رسمي.</div>
            </div>
            {waNumber ? (
              <div className="flex items-center gap-2 shrink-0">
                <WhatsAppButton number={waNumber} text={waText} />
                <LogWhatsappContact opportunityId={o.id} />
              </div>
            ) : null}
          </div>
        );
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {(() => {
            const oppEmails = o.emails.filter((m) => m.direction === "Outbound");
            if (!oppEmails.length) return null;
            return (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />مراسلات الفرصة</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="divide-y divide-border">
                    {oppEmails.map((m) => {
                      const canEdit = m.status === "Draft" || m.status === "Approved";
                      const mAssets = effectiveEmailAssets(m);
                      return (
                        <div key={m.id} className="py-3 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{m.subject}</div>
                            <div className="text-[11px] text-muted-foreground" dir="ltr">{m.toEmail} · {formatDateTime(m.createdAt)}</div>
                          </div>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <EmailStatusBadge status={m.status} />
                            <div className="flex items-center gap-1.5">
                              <MessagePreview subject={m.subject} html={renderEmailHtml(m.body, mAssets.media, { language: m.language, signature })} toEmail={m.toEmail} fromEmail={m.fromEmail} language={m.language} attachments={mAssets.attachments} />
                              {canEdit ? <DraftEditor mode="edit" email={m} /> : null}
                              <MessageActions id={m.id} status={m.status} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })()}
          <Card>
            <CardHeader><CardTitle>التفاصيل</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border/60">
              <Detail label="المنتج/الخدمة المناسبة" value={o.product} />
              <Detail label="سبب الاستهداف" value={o.targetingReason} />
              <Detail label="استراتيجية التواصل" value={o.outreachStrategy} />
              <div className="py-2 flex items-center gap-2 text-sm">
                <CalendarClock className="size-4 text-muted-foreground" />
                <span className="text-muted-foreground">الإجراء التالي:</span>
                <span>{o.nextAction || "—"}</span>
                {o.followupAt ? <Badge variant="warning" className="mr-auto">متابعة {formatDate(o.followupAt)}</Badge> : null}
              </div>
              <Detail label="سبب الكسب / الخسارة" value={o.outcomeReason} />
              <Detail label="ملاحظات" value={o.notes} />
            </CardContent>
          </Card>

          {evidence.length ? (
            <CollapsibleCard title="الأدلة" icon={<FileText className="size-4 text-primary" />}>
              <ul className="space-y-2">
                {evidence.map((ev, i) => (
                  <li key={i} className="text-sm">
                    <span>{ev.text}</span>
                    {ev.url ? <a href={ev.url} target="_blank" rel="noreferrer" dir="ltr" className="text-primary hover:underline mr-2 break-all">{ev.url}</a> : null}
                    {ev.date ? <span className="text-[11px] text-muted-foreground"> · {ev.date}</span> : null}
                  </li>
                ))}
              </ul>
            </CollapsibleCard>
          ) : null}

          <CollapsibleCard title={`المهام (${o.tasks.length})`} icon={<ListChecks className="size-4 text-primary" />}>
            <div className="space-y-3">
              <AddTask opportunityId={o.id} />
              {o.tasks.length ? (
                <div className="divide-y divide-border">
                  {o.tasks.map((t) => (
                    <div key={t.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm">{t.instructions}</div>
                        <div className="text-[11px] text-muted-foreground" title={new Date(t.createdAt).toISOString()}>{timeAgo(t.createdAt)}</div>
                      </div>
                      <TaskStatusBadge status={t.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا مهام بعد.</p>
              )}
            </div>
          </CollapsibleCard>

          <CollapsibleCard title={`سجل المراسلات (${o.emails.length})`} icon={<Mail className="size-4 text-primary" />}>
            {o.emails.length ? (
              <div className="divide-y divide-border">
                {o.emails.map((e) => (
                  <div key={e.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm truncate">{e.subject}</div>
                      <div className="text-[11px] text-muted-foreground" dir="ltr">
                        {e.direction === "Inbound" ? "← " : "→ "}{e.toEmail} · {formatDateTime(e.createdAt)}
                      </div>
                    </div>
                    <EmailStatusBadge status={e.status} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">لا مراسلات مرتبطة بهذه الفرصة بعد.</p>
            )}
          </CollapsibleCard>
        </div>

        {/* Timeline */}
        <div className="space-y-5">
          <CollapsibleCard title="التايم‑لاين" icon={<ActivityIcon className="size-4 text-primary" />} defaultOpen>
            <div className="space-y-4">
              <AddNote opportunityId={o.id} />
              {timeline.length ? (
                <ol className="relative border-r border-border pr-4 space-y-4">
                  {timeline.map((ev, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -right-[22px] top-0.5 flex size-5 items-center justify-center rounded-full bg-primary/10 text-primary">
                        {activityIcon[ev.type] ?? <CheckCircle2 className="size-3.5" />}
                      </span>
                      <div className="text-sm leading-snug">{ev.summary}</div>
                      <div className="text-[11px] text-muted-foreground" title={new Date(ev.at).toISOString()}>{timeAgo(ev.at)}</div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">لا نشاط بعد. ستظهر هنا تغيّرات الحالة والملاحظات والمراسلات.</p>
              )}
            </div>
          </CollapsibleCard>

          <Card>
            <CardHeader><CardTitle>معلومات</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-1.5">
              <div className="flex justify-between"><span className="text-muted-foreground">أُنشئت</span><span title={new Date(o.createdAt).toISOString()}>{formatDateTime(o.createdAt)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">آخر تحديث</span><span title={new Date(o.updatedAt).toISOString()}>{timeAgo(o.updatedAt)}</span></div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
