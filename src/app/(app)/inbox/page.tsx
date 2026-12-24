import Link from "next/link";
import { Inbox as InboxIcon, Mail, Phone, MessageCircle, Building2, Target, Megaphone, Reply, CornerUpLeft, Clock, Sparkles, Paperclip } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OpportunityStatusBadge } from "@/lib/labels";
import { formatDateTime, timeAgo, cn } from "@/lib/utils";
import { getInboxPage, getInboxClassCounts } from "@/lib/services/emails";
import { getBriefingBounds, roundForDate } from "@/lib/services/briefings";
import { OpportunityContext } from "@/components/opportunity-context";
import { Pagination, parsePage } from "@/components/ui/pagination";
import { REPLY_CLASS_LABEL } from "@/lib/reply-classify";
import { toSafeEmailHtml } from "@/lib/sanitize-html";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";
import { replySafety } from "@/lib/mcp-permissions";
import { ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "صندوق الوارد" };

type Cls = "interested" | "requested_stop" | "auto_reply" | "other";
function fmtSize(bytes?: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
const CLASS_BADGE: Record<string, { variant: any; label: string; accent: string }> = {
  interested: { variant: "success", label: REPLY_CLASS_LABEL.interested, accent: "bg-emerald-500" },
  requested_stop: { variant: "danger", label: REPLY_CLASS_LABEL.requested_stop, accent: "bg-destructive" },
  auto_reply: { variant: "muted", label: REPLY_CLASS_LABEL.auto_reply, accent: "bg-muted-foreground/40" },
  other: { variant: "warning", label: REPLY_CLASS_LABEL.other, accent: "bg-amber-500" },
};
const FILTERS: { key: string; label: string }[] = [
  { key: "all", label: "الكل" },
  { key: "interested", label: "مهتم" },
  { key: "other", label: "يحتاج مراجعة" },
  { key: "requested_stop", label: "طلب إيقاف المراسلة" },
  { key: "auto_reply", label: "رد آلي" },
];

const PAGE_SIZE = 25;

export default async function InboxPage({ searchParams }: { searchParams: { class?: string; page?: string } }) {
  const active = FILTERS.some((f) => f.key === searchParams.class) ? searchParams.class! : "all";
  const page = parsePage(searchParams.page);
  const [{ items: rows, total }, counts, briefingBounds] = await Promise.all([
    getInboxPage({ take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE, classification: active }),
    getInboxClassCounts(),
    getBriefingBounds(),
  ]);

  return (
    <div className="animate-in">
      <PageHeader
        icon={<InboxIcon className="size-5" />}
        title="صندوق الوارد"
        description="ردود العملاء على رسائلنا، مع معلومات العميل والرسالة المرسلة والفرصة المرتبطة. الردّ هو أهمّ إشارة في الحلقة."
      />

      {/* Filter chips */}
      <div className="flex flex-wrap items-center gap-1.5 mb-5">
        {FILTERS.map((f) => {
          const on = active === f.key;
          const n = counts[f.key] ?? 0;
          return (
            <Link
              key={f.key}
              href={f.key === "all" ? "/inbox" : `/inbox?class=${f.key}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                on ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary",
              )}
            >
              {f.label}
              <span className={cn("rounded-full px-1.5 text-[10px] font-bold tabular-nums", on ? "bg-white/20" : "bg-muted")}>{n}</span>
            </Link>
          );
        })}
      </div>

      {rows.length ? (
        <div className="space-y-3">
          {rows.map((m) => {
            const cls = (m.classification as string) || "other";
            const badge = CLASS_BADGE[cls] ?? CLASS_BADGE.other;
            const name = m.company?.nameAr || m.company?.nameEn || m.fromEmail;
            const phone = m.company?.whatsapp || m.company?.mobile || m.company?.phone || null;
            return (
              <Card key={m.id} className="relative overflow-hidden">
                <span className={cn("absolute inset-y-0 start-0 z-10 w-1", badge.accent)} aria-hidden />
                <CardContent className="p-0">
                  <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px]">
                    {/* The reply */}
                    <div className="p-4 lg:p-5 min-w-0">
                      <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                            <CornerUpLeft className="size-4 text-emerald-500 shrink-0" />{m.subject || "(بلا موضوع)"}
                          </span>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          {(m as any).classificationSource === "claude" ? (
                            <Badge variant="muted"><Sparkles className="size-3 ml-1" />راجعه Claude</Badge>
                          ) : null}
                        </div>
                        <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1 shrink-0" title={new Date(m.receivedAt ?? m.createdAt).toISOString()}>
                          <Clock className="size-3" />{timeAgo(m.receivedAt ?? m.createdAt)}
                        </span>
                      </div>
                      {m.inReplyTo ? (
                        <div className="mb-2.5 text-[11px] text-muted-foreground">
                          رداً على: <span className="text-foreground">{m.inReplyTo.subject}</span>
                          {m.inReplyTo.sentAt ? <span> · أُرسلت {formatDateTime(m.inReplyTo.sentAt)}</span> : null}
                        </div>
                      ) : null}
                      <div
                        className="rounded-xl border border-border/70 bg-muted/20 px-3.5 py-2.5 text-sm leading-relaxed max-h-56 overflow-auto [&_p]:my-1 [&_a]:text-primary [&_a]:underline"
                        dir="auto"
                        dangerouslySetInnerHTML={{ __html: toSafeEmailHtml(m.body || "") || "<span style='color:#999'>لا محتوى</span>" }}
                      />
                      {(m as any).claudeNote ? (
                        <div className="mt-2 flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/[0.05] px-3 py-2 text-[12px] leading-relaxed">
                          <Sparkles className="size-3.5 shrink-0 mt-0.5 text-primary" />
                          <span><span className="font-semibold text-primary">اقتراح Claude: </span>{(m as any).claudeNote}</span>
                        </div>
                      ) : null}
                      {Array.isArray((m as any).attachments) && (m as any).attachments.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {((m as any).attachments as any[]).map((a, i) =>
                            a?.attachmentId && a?.receivingId ? (
                              <a
                                key={i}
                                href={`/api/inbound/attachment?rid=${encodeURIComponent(a.receivingId)}&aid=${encodeURIComponent(a.attachmentId)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5 text-[11px] hover:border-primary/40 hover:text-primary transition-colors"
                              >
                                <Paperclip className="size-3.5 shrink-0" />
                                <span className="truncate max-w-[180px]" dir="auto">{a.filename || "مرفق"}</span>
                                {a.size ? <span className="text-muted-foreground">({fmtSize(a.size)})</span> : null}
                              </a>
                            ) : null,
                          )}
                        </div>
                      ) : null}
                      <div className="flex items-center gap-2 mt-3 flex-wrap">
                        {replySafety(cls).canReply ? (
                        <DraftEditor
                          mode="create"
                          initial={{ toEmail: m.fromEmail ?? undefined, companyId: m.companyId ?? undefined, opportunityId: m.opportunityId ?? undefined, subject: `Re: ${m.subject ?? ""}`.trim(), body: (m as any).suggestedReply ?? undefined }}
                          trigger={<Button size="sm" className="min-h-11"><Reply className="size-4" />{(m as any).suggestedReply ? "ردّ (باقتراح Claude)" : "ردّ"}</Button>}
                        />
                        ) : (
                          <span className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold", cls === "requested_stop" ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-border bg-muted/60 text-muted-foreground")}>
                            <ShieldAlert className="size-4 shrink-0" />{replySafety(cls).warning}
                          </span>
                        )}
                        {m.opportunityId ? (
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/opportunities/${m.opportunityId}`}><Target className="size-4" />الفرصة</Link>
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {/* Customer + context card */}
                    <div className="border-t lg:border-t-0 lg:border-s border-border/70 bg-card/40 p-4 lg:p-5 space-y-3">
                      <div>
                        {m.companyId ? (
                          <Link href={`/targeting/${m.companyId}`} className="inline-flex items-center gap-1.5 text-sm font-bold hover:text-primary transition-colors">
                            <Building2 className="size-4 text-primary" />{name}
                          </Link>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold"><Building2 className="size-4 text-muted-foreground" />{name}</span>
                        )}
                        {m.company?.sector || m.company?.city ? (
                          <div className="text-[11px] text-muted-foreground mt-0.5">{[m.company?.sector, m.company?.city].filter(Boolean).join(" · ")}</div>
                        ) : null}
                      </div>
                      <div className="space-y-1 text-[11px]">
                        <div className="flex items-center gap-1.5 text-muted-foreground"><Mail className="size-3 shrink-0" /><span dir="ltr" className="truncate">{m.fromEmail}</span></div>
                        {phone ? <div className="flex items-center gap-1.5 text-muted-foreground"><Phone className="size-3 shrink-0" /><span dir="ltr">{phone}</span></div> : null}
                        {m.contact?.name ? <div className="flex items-center gap-1.5 text-muted-foreground"><MessageCircle className="size-3 shrink-0" />{m.contact.name}{m.contact.title ? ` · ${m.contact.title}` : ""}</div> : null}
                      </div>
                      {m.opportunity ? (
                        <div className="rounded-lg border border-border/70 bg-background/60 px-3 py-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Target className="size-3.5 text-primary shrink-0" />
                            <span className="text-xs font-medium truncate">{m.opportunity.need}</span>
                            <OpportunityStatusBadge status={m.opportunity.status} />
                          </div>
                          {m.opportunity.campaign ? (
                            <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-1"><Megaphone className="size-3" />{m.opportunity.campaign.name}</div>
                          ) : null}
                          <div className="mt-1.5">
                            <OpportunityContext
                              compact
                              createdAt={(m.opportunity as any).createdAt}
                              round={roundForDate((m.opportunity as any).createdAt, briefingBounds)}
                              source={(m.company as any)?.discoverySource || null}
                            />
                          </div>
                          {m.opportunity.nextAction ? (
                            <div className="text-[11px] text-primary mt-1 flex items-center gap-1"><Sparkles className="size-3" />{m.opportunity.nextAction}</div>
                          ) : null}
                        </div>
                      ) : (
                        <div className="text-[11px] text-muted-foreground">لا فرصة مرتبطة بهذا الردّ.</div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<InboxIcon className="size-6" />}
          title={active === "all" ? "لا ردود بعد" : "لا ردود في هذا التصنيف"}
          description="تظهر هنا ردود العملاء فور وصولها (عند تهيئة استقبال البريد في Resend). كل ردّ يوقف المسار ويحوّل الفرصة إلى «تم الرد»."
        />
      )}

      <Pagination total={total} page={page} pageSize={PAGE_SIZE} basePath="/inbox" params={{ class: searchParams.class }} />
    </div>
  );
}
