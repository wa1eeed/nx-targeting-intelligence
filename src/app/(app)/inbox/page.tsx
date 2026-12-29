import Link from "next/link";
import { Inbox as InboxIcon, Mail, Phone, MessageCircle, Building2, Target, Megaphone, Reply, CornerUpLeft, Clock, Sparkles, Paperclip } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { OutreachTabs } from "@/components/outreach/outreach-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OpportunityStatusBadge } from "@/lib/labels";
import { formatDateTime, timeAgo, cn } from "@/lib/utils";
import { getInboxPage, getInboxClassCounts } from "@/lib/services/emails";
import { getBriefingBounds, roundForDate } from "@/lib/services/briefings";
import { OpportunityContext } from "@/components/opportunity-context";
import { Pagination, parsePage, clampPage } from "@/components/ui/pagination";
import { REPLY_CLASS_LABEL } from "@/lib/reply-classify";
import { toSafeEmailHtml } from "@/lib/sanitize-html";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";
import { SavedReplies } from "./saved-replies";
import { SavedRepliesManager } from "@/components/outreach/saved-replies-manager";
import { ReplyNextStep } from "@/components/outreach/reply-next-step";
import { listSavedReplies } from "@/lib/services/saved-replies";
import { inboxBoxWhere } from "@/lib/services/emails";
import { prisma } from "@/lib/prisma";
import { REPLY_INTENT_LABEL, classifyReplyIntent, type ReplyIntent } from "@/lib/growth";
import { stripQuotedReply } from "@/lib/reply-classify";
import { replySafety } from "@/lib/mcp-permissions";
import { Input, Field, Select } from "@/components/ui/input";
import {
  setInboxDoneAction, reclassifyInboxAction, archiveInboxAction,
  restoreFromArchiveAction, trashInboxAction, restoreFromTrashAction,
  deleteInboxPermanentlyAction, emptyInboxTrashAction,
} from "@/lib/actions/inbox";
import { suppressAction } from "@/lib/actions/emails";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { CheckCircle2, Undo2, Archive, ArchiveRestore, Trash2, RotateCcw } from "lucide-react";
import { ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "ردود العملاء" };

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

export default async function InboxPage({ searchParams }: { searchParams: { class?: string; page?: string; q?: string; state?: string; box?: string; intent?: string } }) {
  const active = FILTERS.some((f) => f.key === searchParams.class) ? searchParams.class! : "all";
  const page = parsePage(searchParams.page);
  const q = (searchParams.q ?? "").trim();
  const state = ["open", "done"].includes(searchParams.state ?? "") ? searchParams.state! : "all";
  const box = (["archive", "trash"].includes(searchParams.box ?? "") ? searchParams.box : "inbox") as "inbox" | "archive" | "trash";
  const intent = searchParams.intent && searchParams.intent in REPLY_INTENT_LABEL ? searchParams.intent : "all";
  // Effective intent = saved replyIntent, else classified from the text —
  // the same definition the chips, the filter and each reply card use, so
  // counts never disagree with the list (legacy replies have no saved intent).
  const effectiveIntent = (m: any): string =>
    m.replyIntent || classifyReplyIntent(stripQuotedReply(`${m.subject ?? ""} ${(m.body || "").replace(/<[^>]+>/g, " ")}`));
  const [pageResult, counts, briefingBounds, savedReplies, intentRows] = await Promise.all([
    intent === "all"
      ? getInboxPage({ take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE, classification: active, q, state, box })
      : getInboxPage({ take: 500, skip: 0, classification: active, q, state, box }).then((r) => {
          const matched = r.items.filter((m: any) => effectiveIntent(m) === intent);
          return { items: matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: matched.length };
        }),
    getInboxClassCounts(),
    getBriefingBounds(),
    listSavedReplies({ activeOnly: false }).catch(() => []),
    prisma.emailMessage.findMany({
      where: { direction: "Inbound", AND: [inboxBoxWhere(box)] } as any,
      select: { replyIntent: true, subject: true, body: true } as any, take: 2000,
    }).catch(() => [] as any[]),
  ]);
  const { items: rows, total } = pageResult;
  const intentCounts: Record<string, number> = {};
  for (const m of intentRows as any[]) { const k = effectiveIntent(m); intentCounts[k] = (intentCounts[k] ?? 0) + 1; }

  return (
    <div className="animate-in">
      <PageHeader
        icon={<InboxIcon className="size-5" />}
        title="ردود العملاء"
        description="ردود العملاء على رسائلنا، مع رسالتنا الأصلية وبيانات الشركة."
      />
      <OutreachTabs active="inbox" />
      <SavedRepliesManager replies={savedReplies as any} />

      {/* Triage first (expert inbox standard): what needs the owner, in
          decision order, before the list. Counts are the same class counts
          the filter chips use — one truth. */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="ملخص فرز الردود">
        {[
          { label: "تنتظرك", value: counts.open ?? 0, hint: "ابدأ من هنا", cls: "text-amber-800 dark:text-amber-300", href: "/inbox?state=open" },
          { label: "مهتم ولسا ما خلصت منه", value: counts.open_interested ?? 0, hint: "ردّ وحرّك الفرصة", cls: "text-emerald-700 dark:text-emerald-300", href: "/inbox?class=interested&state=open" },
          { label: "يحتاج تراجعه ولسا ما خلصت منه", value: counts.open_other ?? 0, hint: "صنّف ثم قرّر", cls: "text-primary", href: "/inbox?class=other&state=open" },
          { label: "طلب إيقاف المراسلة", value: counts.requested_stop ?? 0, hint: "لا تردّ — راجِع وأضف للمنع إن تأكدت", cls: "text-destructive", href: "/inbox?class=requested_stop" },
        ].map((k) => (
          <Link key={k.label} href={k.href} className="rounded-2xl border border-border/70 bg-card px-5 py-4 card-elev transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
            <div className={`text-2xl font-extrabold tabular-nums leading-[1.3] ${k.cls}`}>{k.value}</div>
            <div className="text-sm font-bold leading-[1.45]">{k.label}</div>
            <div className="text-xs text-muted-foreground leading-[1.5]">{k.hint}</div>
          </Link>
        ))}
      </div>
      <p className="mb-4 text-[13px] leading-relaxed text-muted-foreground">
        الترتيب: الأحدث وصولاً أولاً. كل ردّ بشري يوقف المتابعات الآلية عن الشركة كلها فور وصوله، فلا تصل أي جهة فيها متابعات بعد رده.
        {total ? <> المعروض الآن <b className="text-foreground tabular-nums">{rows.length}</b> من <b className="text-foreground tabular-nums">{total}</b> رداً مطابقاً للتصفية.</> : null}
      </p>

      {/* Boxes: inbox / archive / trash — one box per reply, counts match lists */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="صناديق الردود">
        {[
          { key: "inbox", label: "ردود العملاء", count: counts.all ?? 0, icon: InboxIcon },
          { key: "archive", label: "الأرشيف", count: counts.archive ?? 0, icon: Archive },
          { key: "trash", label: "السلة", count: counts.trash ?? 0, icon: Trash2 },
        ].map((b) => (
          <Link key={b.key} scroll={false} role="tab" aria-selected={box === b.key}
            href={b.key === "inbox" ? "/inbox" : `/inbox?box=${b.key}`}
            className={cn("inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
              box === b.key ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary")}>
            <b.icon className="size-4" />{b.label}
            <span className={cn("rounded-full px-1.5 text-xs font-bold tabular-nums", box === b.key ? "bg-white/20" : "bg-muted")}>{b.count}</span>
          </Link>
        ))}
        {box === "trash" && (counts.trash ?? 0) > 0 ? (
          <ConfirmAction
            action={emptyInboxTrashAction}
            fields={{}}
            title={`إفراغ السلة (${counts.trash} رد)`}
            consequence="بينحذف كل اللي في السلة نهائي وما تقدر ترجعه. الردود اللي برا السلة والأرشيف ما بتتأثر."
            confirmLabel="نعم، احذف الكل نهائياً"
            variant="destructive"
            trigger={<Button type="button" size="sm" variant="outline" className="ms-auto min-h-11 text-destructive"><Trash2 className="size-4" />إفراغ السلة — حذف الكل نهائياً</Button>}
          />
        ) : null}
      </div>
      {box !== "inbox" ? (
        <p className="mb-4 text-[13px] leading-relaxed text-muted-foreground">
          {box === "archive"
            ? "هذي ردود شلتها من قائمتك وحفظتها هنا. رجّع أي رد لقائمتك، أو انقله للسلة."
            : "لسا ما انحذف شيء نهائي. رجّع أي رد لقائمتك، أو احذفه نهائي لحاله، أو افرغ السلة كلها."}
        </p>
      ) : null}

      <form method="get" role="search" className="mb-4 flex flex-wrap items-end gap-3">
        {active !== "all" ? <input type="hidden" name="class" value={active} /> : null}
        {box !== "inbox" ? <input type="hidden" name="box" value={box} /> : null}
        <div className="min-w-0 sm:min-w-[14rem] flex-1">
          <Field label="دور في الردود بالموضوع أو النص أو المرسل أو الشركة" htmlFor="inbox-q"><Input id="inbox-q" name="q" defaultValue={q} placeholder="ابحث…" /></Field>
        </div>
        <Field label="خلصت منها؟" htmlFor="inbox-state">
          <Select id="inbox-state" name="state" defaultValue={state} className="w-full min-w-0 sm:w-44">
            <option value="all">الكل ({counts.all ?? 0})</option>
            <option value="open">مفتوحة ({counts.open ?? 0})</option>
            <option value="done">منجزة ({counts.done ?? 0})</option>
          </Select>
        </Field>
        <Button type="submit" variant="outline">تصفية</Button>
        {q || state !== "all" || active !== "all" ? <Button asChild variant="ghost"><Link href="/inbox">مسح الكل</Link></Button> : null}
      </form>

      {/* Filter chips */}
      <div className="flex flex-wrap items-center gap-1.5 mb-5">
        {FILTERS.map((f) => {
          const on = active === f.key;
          const n = counts[f.key] ?? 0;
          return (
            <Link scroll={false}
              aria-current={on ? "page" : undefined}
              key={f.key}
              href={`/inbox?${new URLSearchParams({ ...(f.key !== "all" ? { class: f.key } : {}), ...(q ? { q } : {}), ...(state !== "all" ? { state } : {}), ...(box !== "inbox" ? { box } : {}) }).toString()}`}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                on ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary",
              )}
            >
              {f.label}
              <span className={cn("rounded-full px-1.5 text-xs font-bold tabular-nums", on ? "bg-white/20" : "bg-muted")}>{n}</span>
            </Link>
          );
        })}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-1.5" role="group" aria-label="تصفية حسب نية الرد">
        <span className="text-xs font-extrabold text-muted-foreground">النية:</span>
        {[{ key: "all", label: "كل النيات" }, ...Object.entries(REPLY_INTENT_LABEL).map(([key, label]) => ({ key, label }))].map((f) => {
          const on = intent === f.key;
          const n = f.key === "all" ? Object.values(intentCounts).reduce((a, b) => a + (b || 0), 0) : (intentCounts[f.key] ?? 0);
          return (
            <Link scroll={false} aria-current={on ? "page" : undefined} key={f.key}
              href={`/inbox?${new URLSearchParams({ ...(active !== "all" ? { class: active } : {}), ...(q ? { q } : {}), ...(state !== "all" ? { state } : {}), ...(box !== "inbox" ? { box } : {}), ...(f.key !== "all" ? { intent: f.key } : {}) }).toString()}`}
              className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                on ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary")}>
              {f.label}
              <span className={cn("rounded-full px-1.5 text-xs font-bold tabular-nums", on ? "bg-white/20" : "bg-muted")}>{n}</span>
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
                          {(m as any).classificationSource === "owner" ? <Badge variant="muted">صنّفه المالك</Badge> : null}
                          {(m as any).doneAt ? <Badge variant="success"><CheckCircle2 className="size-3" />منجز</Badge> : null}
                          {(m as any).archivedAt && box === "archive" ? <Badge variant="muted"><Archive className="size-3" />مؤرشف</Badge> : null}
                          {(m as any).trashedAt && box === "trash" ? <Badge variant="danger"><Trash2 className="size-3" />في السلة</Badge> : null}
                        </div>
                        <span className="text-xs text-muted-foreground inline-flex items-center gap-1 shrink-0">
                          <Clock className="size-3" />وصل {formatDateTime(m.receivedAt ?? m.createdAt)} · {timeAgo(m.receivedAt ?? m.createdAt)}
                        </span>
                      </div>
                      {m.inReplyTo ? (
                        <div className="mb-2.5 text-xs text-muted-foreground">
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
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5 text-xs hover:border-primary/40 hover:text-primary transition-colors"
                              >
                                <Paperclip className="size-3.5 shrink-0" />
                                <span className="truncate max-w-[180px]" dir="auto">{a.filename || "مرفق"}</span>
                                {a.size ? <span className="text-muted-foreground">({fmtSize(a.size)})</span> : null}
                              </a>
                            ) : null,
                          )}
                        </div>
                      ) : null}
                      {replySafety(cls).warning ? (
                        <div role="note" className={cn("mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[13px] leading-relaxed", cls === "requested_stop" ? "border-destructive/40 bg-destructive/[0.06] text-destructive" : "border-amber-500/40 bg-amber-500/[0.06]")}>
                          <ShieldAlert className="size-4 shrink-0 mt-0.5" />
                          <span>{replySafety(cls).warning}</span>
                        </div>
                      ) : null}
                      {replySafety(cls).canReply ? (
                        <SavedReplies
                          replies={savedReplies as any}
                          intent={(((m as any).replyIntent as ReplyIntent) || classifyReplyIntent(stripQuotedReply((m.body || "").replace(/<[^>]+>/g, " "))))}
                          draftInitial={{ toEmail: m.fromEmail ?? undefined, companyId: m.companyId ?? undefined, opportunityId: m.opportunityId ?? undefined, subject: `Re: ${m.subject ?? ""}`.trim() }}
                        />
                      ) : null}
                      {box === "inbox" ? (
                        <ReplyNextStep id={m.id}
                          intent={((m as any).replyIntent as string) || classifyReplyIntent(stripQuotedReply((m.body || "").replace(/<[^>]+>/g, " ")))}
                          intentSource={(m as any).replyIntentSource ?? null} />
                      ) : null}
                      <div className="flex items-center gap-2 mt-3 flex-wrap">
                        {replySafety(cls).canReply ? (
                        <DraftEditor
                          mode="create"
                          initial={{ toEmail: m.fromEmail ?? undefined, companyId: m.companyId ?? undefined, opportunityId: m.opportunityId ?? undefined, subject: `Re: ${m.subject ?? ""}`.trim(), body: (m as any).suggestedReply ?? undefined }}
                          trigger={<Button size="sm" className="min-h-11"><Reply className="size-4" />{(m as any).suggestedReply ? "ردّ (باقتراح Claude)" : "ردّ"}</Button>}
                        />
                        ) : cls === "requested_stop" && m.fromEmail ? (
                          <ConfirmAction
                            action={suppressAction}
                            fields={{ email: m.fromEmail }}
                            title="إضافة العنوان إلى الممنوعين من المراسلة"
                            description={m.fromEmail}
                            consequence="لن تصله أي رسائل من المنصة بعدها في أي حملة أو متابعة. هذا قرارك المؤكد بعد قراءة رده — التصنيف وحده لا يمنع تلقائياً."
                            confirmLabel="نعم، امنع العنوان"
                            variant="destructive"
                            trigger={<Button type="button" size="sm" variant="outline" className="min-h-11 text-destructive"><ShieldAlert className="size-4" />إضافة للممنوعين</Button>}
                          />
                        ) : null}
                        {m.opportunityId ? (
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/opportunities/${m.opportunityId}`}><Target className="size-4" />الفرصة</Link>
                          </Button>
                        ) : null}
                        <form action={setInboxDoneAction}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="done" value={(m as any).doneAt ? "0" : "1"} />
                          <Button type="submit" size="sm" variant="outline" className="min-h-11">
                            {(m as any).doneAt ? <><Undo2 className="size-4" />إعادة فتح</> : <><CheckCircle2 className="size-4" />تعليم كمنجز</>}
                          </Button>
                        </form>
                        {box === "inbox" ? (
                          <>
                            <form action={archiveInboxAction}>
                              <input type="hidden" name="id" value={m.id} />
                              <Button type="submit" size="sm" variant="outline" className="min-h-11"><Archive className="size-4" />أرشفة</Button>
                            </form>
                            <form action={trashInboxAction}>
                              <input type="hidden" name="id" value={m.id} />
                              <Button type="submit" size="sm" variant="ghost" className="min-h-11 text-destructive"><Trash2 className="size-4" />نقل للسلة</Button>
                            </form>
                          </>
                        ) : box === "archive" ? (
                          <>
                            <form action={restoreFromArchiveAction}>
                              <input type="hidden" name="id" value={m.id} />
                              <Button type="submit" size="sm" className="min-h-11"><ArchiveRestore className="size-4" />إعادة لردود العملاء</Button>
                            </form>
                            <form action={trashInboxAction}>
                              <input type="hidden" name="id" value={m.id} />
                              <Button type="submit" size="sm" variant="ghost" className="min-h-11 text-destructive"><Trash2 className="size-4" />نقل للسلة</Button>
                            </form>
                          </>
                        ) : (
                          <>
                            <form action={restoreFromTrashAction}>
                              <input type="hidden" name="id" value={m.id} />
                              <Button type="submit" size="sm" className="min-h-11"><RotateCcw className="size-4" />استعادة لردود العملاء</Button>
                            </form>
                            <ConfirmAction
                              action={deleteInboxPermanentlyAction}
                              fields={{ id: m.id }}
                              title="حذف هذا الرد نهائياً"
                              consequence="سيُحذف الرد من السلة نهائياً ولا يمكن استرجاعه. الفرصة والشركة لا تتأثران."
                              confirmLabel="نعم، احذف نهائياً"
                              variant="destructive"
                              trigger={<Button type="button" size="sm" variant="outline" className="min-h-11 text-destructive"><Trash2 className="size-4" />حذف نهائي</Button>}
                            />
                          </>
                        )}
                        {box === "inbox" ? (
                        <form action={reclassifyInboxAction} className="flex flex-wrap items-end gap-1.5">
                          <input type="hidden" name="id" value={m.id} />
                          <Field label="إعادة تصنيف" htmlFor={`reclass-${m.id}`}>
                            <Select id={`reclass-${m.id}`} name="classification" defaultValue={cls} className="w-44">
                              <option value="interested">مهتم</option>
                              <option value="other">يحتاج مراجعة</option>
                              <option value="requested_stop">طلب إيقاف المراسلة</option>
                              <option value="auto_reply">رد آلي</option>
                            </Select>
                          </Field>
                          <Button type="submit" size="sm" variant="ghost" className="min-h-11">حفظ التصنيف</Button>
                          <span className="text-xs text-muted-foreground">تغيير التصنيف لحاله ما يمنع العميل ولا يرسل له شيء</span>
                        </form>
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
                          <div className="text-xs text-muted-foreground mt-0.5">{[m.company?.sector, m.company?.city].filter(Boolean).join(" · ")}</div>
                        ) : null}
                      </div>
                      <div className="space-y-1 text-xs">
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
                            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><Megaphone className="size-3" />{m.opportunity.campaign.name}</div>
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
                            <div className="text-xs text-primary mt-1 flex items-center gap-1"><Sparkles className="size-3" />{m.opportunity.nextAction}</div>
                          ) : null}
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground">هالرد مو مربوط بفرصة.</div>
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
          title={box === "archive" ? "الأرشيف فارغ" : box === "trash" ? "السلة فارغة" : q || state !== "all" || active !== "all" ? "ما فيه ردود تطابق بحثك" : "ما جاءت ردود للحين"}
          description="إذا رد عميل يظهر رده هنا، وتوقف المتابعة التلقائية عنه."
        />
      )}

      <Pagination total={total} page={clampPage(page, total, PAGE_SIZE)} pageSize={PAGE_SIZE} basePath="/inbox" params={{ class: searchParams.class, q: q || undefined, state: state !== "all" ? state : undefined, box: box !== "inbox" ? box : undefined, intent: intent !== "all" ? intent : undefined }} />
    </div>
  );
}
