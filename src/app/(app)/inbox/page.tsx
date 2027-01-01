import Link from "next/link";
import { displayNextAction, isReplyStopped } from "@/lib/reply-stopped";
import { ReplyStoppedSticker } from "@/components/outreach/reply-stopped-sticker";
import {
  Inbox as InboxIcon, Mail, Phone, MessageCircle, Building2, Target, Megaphone,
  Reply, Clock, Sparkles, Paperclip, CheckCircle2, Undo2, Archive, ArchiveRestore,
  Trash2, RotateCcw, ShieldAlert, Search, X, ArrowRight, ChevronLeft,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { OpportunityStatusBadge } from "@/lib/labels";
import { opportunityDisplayName } from "@/lib/opportunity-display";
import { formatDateTime, timeAgo, cn } from "@/lib/utils";
import { getInboxPage, getInboxClassCounts, getInboxItem, getInboxStageCounts } from "@/lib/services/emails";
import { INBOX_STAGES, inboxStage } from "@/lib/inbox-funnel";
import { getBriefingBounds, roundForDate } from "@/lib/services/briefings";
import { OpportunityContext } from "@/components/opportunity-context";
import { Pagination, parsePage, clampPage } from "@/components/ui/pagination";
import { REPLY_CLASS_LABEL, stripQuotedReply } from "@/lib/reply-classify";
import { replyWait } from "@/lib/countdown";
import { toSafeEmailHtml } from "@/lib/sanitize-html";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";
import { SavedReplies } from "./saved-replies";
import { IntentCorrect, NextStep, StageMove, StageMoveCompact } from "./action-panel";
import { SavedRepliesManager } from "@/components/outreach/saved-replies-manager";
import { listSavedReplies } from "@/lib/services/saved-replies";
import { REPLY_INTENT_LABEL, classifyReplyIntent, type ReplyIntent } from "@/lib/growth";
import { replySafety } from "@/lib/mcp-permissions";
import { Input, Field, Select } from "@/components/ui/input";
import {
  setInboxDoneAction, reclassifyInboxAction, archiveInboxAction,
  restoreFromArchiveAction, trashInboxAction, restoreFromTrashAction,
  deleteInboxPermanentlyAction, emptyInboxTrashAction,
} from "@/lib/actions/inbox";
import { suppressAction } from "@/lib/actions/emails";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { AutoFilterForm } from "@/components/auto-filter-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "ردود العملاء" };

function fmtSize(bytes?: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Saudi number → international digits for tel:/wa.me, or null if unusable. */
function intlPhone(raw?: string | null): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^\d]/g, "");
  if (d.startsWith("00966")) d = d.slice(2);
  else if (d.startsWith("05") && d.length === 10) d = `966${d.slice(1)}`;
  else if (d.startsWith("5") && d.length === 9) d = `966${d}`;
  return d.length >= 11 ? d : null;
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
const chipCls = (on: boolean) =>
  cn("inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
    on ? "bg-gradient-to-l from-[#0aa6a6] to-[#046077] text-white shadow-sm" : "border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary");

/** One numbered decision step in the action panel — the order the owner
 *  actually decides in, top to bottom, same on mobile and desktop. */
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border/60 pt-4 first:border-t-0 first:pt-0" aria-label={title}>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#0aa6a6] to-[#046077] text-xs font-extrabold tabular-nums text-white" aria-hidden>{n}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

export default async function InboxPage({ searchParams }: { searchParams: { class?: string; page?: string; q?: string; state?: string; box?: string; intent?: string; reply?: string; stage?: string } }) {
  const active = FILTERS.some((f) => f.key === searchParams.class) ? searchParams.class! : "all";
  const page = parsePage(searchParams.page);
  const q = (searchParams.q ?? "").trim();
  const state = ["open", "done"].includes(searchParams.state ?? "") ? searchParams.state! : "all";
  const box = (["archive", "trash"].includes(searchParams.box ?? "") ? searchParams.box : "inbox") as "inbox" | "archive" | "trash";
  const intent = searchParams.intent && searchParams.intent in REPLY_INTENT_LABEL ? searchParams.intent : "all";
  const stage = inboxStage(searchParams.stage)?.key ?? "all";
  // Effective intent = saved replyIntent, else classified from the text —
  // the same definition the chips, the filter and each reply card use, so
  // counts never disagree with the list (legacy replies have no saved intent).
  const effectiveIntent = (m: any): string => {
    const fromBody = classifyReplyIntent(stripQuotedReply((m.body || "").replace(/<[^>]+>/g, " ")));
    // A polite deferral in the body wins over a saved meeting guess.
    if (fromBody === "not_now") return "not_now";
    return m.replyIntent || fromBody;
  };
  const [pageResult, counts, briefingBounds, savedReplies, stageCounts] = await Promise.all([
    intent === "all"
      ? getInboxPage({ take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE, classification: active, q, state, box, stage })
      : getInboxPage({ take: 500, skip: 0, classification: active, q, state, box, stage }).then((r) => {
          const matched = r.items.filter((m: any) => effectiveIntent(m) === intent);
          return { items: matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: matched.length };
        }),
    getInboxClassCounts(),
    getBriefingBounds(),
    listSavedReplies({ activeOnly: false }).catch(() => []),
    getInboxStageCounts(box),
  ]);
  const detail = searchParams.reply ? await getInboxItem(searchParams.reply) : null;
  const { items: listRows, total } = pageResult;
  const rows = detail ? [detail as any] : listRows;
  const filtered = Boolean(q || state !== "all" || active !== "all" || intent !== "all" || stage !== "all");
  const qs = (patch: Record<string, string | undefined>) => {
    const base: Record<string, string> = {};
    if (active !== "all") base.class = active;
    if (q) base.q = q;
    if (state !== "all") base.state = state;
    if (box !== "inbox") base.box = box;
    if (intent !== "all") base.intent = intent;
    if (stage !== "all") base.stage = stage;
    for (const [k, v] of Object.entries(patch)) { if (v) base[k] = v; else delete base[k]; }
    const s = new URLSearchParams(base).toString();
    return s ? `/inbox?${s}` : "/inbox";
  };

  return (
    <div className="animate-in motion-reduce:animate-none">
      <PageHeader
        icon={<InboxIcon className="size-5" />}
        title="ردود العملاء"
        description="اقرأ الرد، ثم قرّر من الإجراءات جنبه. الرد البشري يوقف المتابعات الآلية عن شركته. هذي القائمة تشمل ردود بيانات الاختبار؛ عدّاد الرئيسية والأداء يحسب ردود العملاء الحقيقيين فقط، فالفرق بين الرقمين هو ردود الاختبار."
      />

      {/* List chrome only: inside a reply detail, only back + detail show
          (owner 2027-01-01) — no boxes, search, funnel or filter chips. */}
      {!detail ? (<>
      {/* Boxes + search on one toolbar */}
      <div className="mb-4 flex flex-col gap-3 rounded-[22px] border border-border bg-card p-3 shadow-sm sm:p-4 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="صناديق الردود">
          {[
            { key: "inbox", label: "ردود العملاء", count: counts.all ?? 0, icon: InboxIcon },
            { key: "archive", label: "الأرشيف", count: counts.archive ?? 0, icon: Archive },
            { key: "trash", label: "السلة", count: counts.trash ?? 0, icon: Trash2 },
          ].map((b) => (
            <Link key={b.key} scroll={false} role="tab" aria-selected={box === b.key}
              href={b.key === "inbox" ? "/inbox" : `/inbox?box=${b.key}`}
              className={cn("inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 text-sm font-bold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                box === b.key ? "bg-gradient-to-l from-[#0aa6a6] to-[#046077] text-white shadow-sm" : "border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary")}>
              <b.icon className="size-4" aria-hidden />{b.label}<span className={cn("rounded-full px-2 py-0.5 text-xs font-extrabold tabular-nums", box === b.key ? "bg-white/20 text-white" : "bg-primary/10 text-primary")}>{b.count}</span>
            </Link>
          ))}
        </div>
        {box === "trash" && (counts.trash ?? 0) > 0 ? (
          <ConfirmAction
            action={emptyInboxTrashAction}
            fields={{}}
            title={`إفراغ السلة (${counts.trash} رد)`}
            consequence="بينحذف كل اللي في السلة نهائي وما تقدر ترجعه. الردود اللي برا السلة والأرشيف ما بتتأثر."
            confirmLabel="نعم، احذف الكل نهائياً"
            variant="destructive"
            trigger={<Button type="button" size="sm" variant="outline" className="min-h-11 text-destructive"><Trash2 className="size-4" aria-hidden />إفراغ السلة</Button>}
          />
        ) : null}
        <AutoFilterForm role="search" className="flex w-full min-w-0 flex-wrap items-end gap-2 lg:w-auto lg:flex-1 lg:justify-end">
          {active !== "all" ? <input type="hidden" name="class" value={active} /> : null}
          {box !== "inbox" ? <input type="hidden" name="box" value={box} /> : null}
          {intent !== "all" ? <input type="hidden" name="intent" value={intent} /> : null}
          {stage !== "all" ? <input type="hidden" name="stage" value={stage} /> : null}
          <div className="min-w-[12rem] flex-1 sm:max-w-sm">
            <Field label="ابحث في الردود" htmlFor="inbox-q">
              <Input id="inbox-q" name="q" defaultValue={q} placeholder="موضوع، نص، مرسل، أو عميل محتمل…" className="min-h-11" />
            </Field>
          </div>
          <Field label="خلصت منها؟" htmlFor="inbox-state">
            <Select id="inbox-state" name="state" defaultValue={state} className="min-h-11 w-36">
              <option value="all">الكل</option>
              <option value="open">مفتوحة</option>
              <option value="done">منجزة</option>
            </Select>
          </Field>
          {filtered ? (
            <Button asChild variant="ghost" className="min-h-11">
              <Link href={box === "inbox" ? "/inbox" : `/inbox?box=${box}`}><X className="size-4" aria-hidden />مسح الكل</Link>
            </Button>
          ) : null}
        </AutoFilterForm>
      </div>
      {box !== "inbox" ? (
        <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
          {box === "archive"
            ? "هذي ردود شلتها من قائمتك وحفظتها هنا. رجّع أي رد لقائمتك، أو انقله للسلة."
            : "لسا ما انحذف شيء نهائي. رجّع أي رد لقائمتك، أو احذفه نهائي لحاله، أو افرغ السلة كلها."}
        </p>
      ) : null}

      {/* CRM funnel: opportunity stage of each reply, counts + filter.
          Classification below stays a filter — a message property, not a stage. */}
      <nav aria-label="مسار مراحل الفرص" className="mb-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ol className="flex min-w-max items-stretch gap-1">
          {[{ key: "all", label: "كل المراحل", count: Object.values(stageCounts).reduce((a, b) => a + b, 0) },
            ...INBOX_STAGES.map((s) => ({ key: s.key, label: s.label, count: stageCounts[s.key] ?? 0 }))].map((s, i, arr) => {
            const on = stage === s.key;
            return (
              <li key={s.key} className="flex items-center gap-1">
                <Link scroll={false} aria-current={on ? "page" : undefined}
                  href={qs({ stage: s.key !== "all" ? s.key : undefined, reply: undefined })}
                  className={cn("flex min-h-14 min-w-[5.5rem] flex-col items-center justify-center rounded-[22px] px-3.5 py-2 text-center shadow-sm transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    on ? "bg-gradient-to-b from-[#0aa6a6] to-[#046077] text-white" : "border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary")}>
                  <span className="text-[13px] font-extrabold leading-tight">{s.label}</span>
                  <span className={cn("text-base font-extrabold tabular-nums", s.count === 0 && !on && "opacity-50")}>{s.count}</span>
                </Link>
                {i < arr.length - 1 ? <ChevronLeft className="size-4 shrink-0 text-muted-foreground/50" aria-hidden /> : null}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Class + intent filters: one scrollable row each, never a wall */}
      <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="تصفية حسب تصنيف الرد">
        <span className="shrink-0 text-xs font-extrabold text-muted-foreground">التصنيف:</span>
        {FILTERS.map((f) => {
          const on = active === f.key;
          return (
            <Link scroll={false} aria-current={on ? "page" : undefined} key={f.key}
              href={qs({ class: f.key !== "all" ? f.key : undefined })} className={chipCls(on)}>
              {f.label}
            </Link>
          );
        })}
      </div>
      {/* Intent is the finer filter: on demand, not a second chip wall.
          Opens itself when an intent filter is active (deep links). */}
      <details className="mb-5" open={intent !== "all"}>
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-2xl bg-secondary px-3.5 text-sm font-bold text-secondary-foreground transition-colors hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 [&::-webkit-details-marker]:hidden">
          تصفية بالنية{intent !== "all" ? `: ${REPLY_INTENT_LABEL[intent as ReplyIntent]}` : ""}
          <span aria-hidden className="text-muted-foreground">▾</span>
        </summary>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="تصفية حسب نية الرد">
        <span className="shrink-0 text-xs font-extrabold text-muted-foreground">النية:</span>
        {[{ key: "all", label: "كل النيات" }, ...Object.entries(REPLY_INTENT_LABEL).map(([key, label]) => ({ key, label }))].map((f) => {
          const on = intent === f.key;
          return (
            <Link scroll={false} aria-current={on ? "page" : undefined} key={f.key}
              href={qs({ intent: f.key !== "all" ? f.key : undefined })} className={chipCls(on)}>
              {f.label}
            </Link>
          );
        })}
      </div>
      </details>
      </>) : null}

      {detail ? (
        <Link href={qs({})} className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-border bg-card px-4 text-sm font-extrabold shadow-sm hover:border-primary/40 hover:text-primary">
          <ArrowRight className="size-4" aria-hidden />رجوع لقائمة الردود
        </Link>
      ) : null}
      {!detail && listRows.length ? (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2" aria-label="قائمة ردود العملاء الواردة">
          {listRows.map((m: any) => {
            const cls = (m.classification as string) || "other";
            const badge = CLASS_BADGE[cls] ?? CLASS_BADGE.other;
            const name = m.company?.nameAr || m.company?.nameEn || m.fromEmail;
            const snippet = stripQuotedReply((m.body || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
            const done = Boolean(m.doneAt);
            const w = !done ? replyWait(m.receivedAt ?? m.createdAt) : null;
            return (
              <article key={m.id} data-reply-list-card
                className="group relative overflow-clip rounded-[22px] border border-border bg-card p-5 shadow-sm transition hover:border-primary/50 hover:shadow-md motion-reduce:transition-none">
                <span className={cn("absolute inset-y-0 start-0 w-1.5", badge.accent)} aria-hidden />
                <Link href={qs({ reply: m.id })} aria-label={`افتح رد ${name}`}
                  className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[15px] font-extrabold">
                      <Building2 className="size-4 shrink-0 text-primary" aria-hidden />
                      <span className="truncate">{name}</span>
                    </span>
                    <ChevronLeft className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5" aria-hidden />
                  </div>
                  <p className="mt-1.5 line-clamp-1 text-sm font-bold" dir="auto">{m.subject || "(بلا موضوع)"}</p>
                  <p className="mt-1 line-clamp-2 min-h-10 text-[13px] leading-relaxed text-muted-foreground" dir="auto">{snippet || "لا محتوى نصي"}</p>
                </Link>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">المرحلة:
                    {m.opportunity ? <OpportunityStatusBadge status={m.opportunity.status} /> : <Badge variant="muted">بلا فرصة</Badge>}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">التصنيف:
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">المعالجة:
                    {done ? <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />منجز</Badge>
                      : w ? <Badge variant={w.level === "red" ? "danger" : w.level === "amber" ? "warning" : "muted"}>{w.label}</Badge>
                      : <Badge variant="muted">ينتظر ردك</Badge>}
                  </span>
                  <span className="ms-auto inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                    <Clock className="size-3.5" aria-hidden />{timeAgo(m.receivedAt ?? m.createdAt)} · {formatDateTime(m.receivedAt ?? m.createdAt)}
                  </span>
                </div>
                {m.opportunityId && m.opportunity ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
                    <span className="text-xs font-bold text-muted-foreground">انقل المرحلة:</span>
                    <StageMoveCompact opportunityId={m.opportunityId} status={m.opportunity.status} />
                  </div>
                ) : null}
                {m.fromEmail ? <p className="mt-2 text-xs text-muted-foreground" dir="ltr">{m.fromEmail}</p> : null}
              </article>
            );
          })}
        </div>
      ) : detail && rows.length ? (
        <div className="space-y-4">
          {rows.map((m) => {
            const cls = (m.classification as string) || "other";
            const badge = CLASS_BADGE[cls] ?? CLASS_BADGE.other;
            const name = m.company?.nameAr || m.company?.nameEn || m.fromEmail;
            const phone = m.company?.whatsapp || m.company?.mobile || m.company?.phone || null;
            const intl = intlPhone(phone);
            const safety = replySafety(cls);
            const replyIntent = effectiveIntent(m) as ReplyIntent;
            const draftInitial = {
              toEmail: m.fromEmail ?? undefined,
              companyId: m.companyId ?? undefined,
              opportunityId: m.opportunityId ?? undefined,
              subject: `Re: ${m.subject ?? ""}`.trim(),
            };
            const done = Boolean((m as any).doneAt);
            return (
              <Card key={m.id} className="relative overflow-clip rounded-[22px] shadow-sm">
                <span className={cn("absolute inset-y-0 start-0 z-10 w-1", badge.accent)} aria-hidden />
                <CardContent className="p-0">
                  <article data-reply-card aria-label={`رد من ${name}`}>
                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
                    {/* ── 1) The message itself, first and widest ── */}
                    <div className="min-w-0 p-4 pb-24 sm:p-5 sm:pb-24 lg:pb-5">
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                        <div className="min-w-0">
                          {m.companyId ? (
                            <Link href={`/targeting/${m.companyId}`}
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-[15px] font-extrabold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 lg:min-h-0">
                              <Building2 className="size-4 shrink-0 text-primary" aria-hidden />{name}
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[15px] font-extrabold">
                              <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />{name}
                            </span>
                          )}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                            {m.company?.sector || m.company?.city ? (
                              <span>{[m.company?.sector, m.company?.city].filter(Boolean).join(" · ")}</span>
                            ) : null}
                            {m.contact?.name ? <span>{m.contact.name}{m.contact.title ? ` · ${m.contact.title}` : ""}</span> : null}
                            {m.fromEmail ? (
                              <span className="inline-flex items-center gap-1"><Mail className="size-3 shrink-0" aria-hidden /><span dir="ltr">{m.fromEmail}</span></span>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                            <Clock className="size-3.5" aria-hidden />
                            وصل {formatDateTime(m.receivedAt ?? m.createdAt)} · {timeAgo(m.receivedAt ?? m.createdAt)}
                          </span>
                          <span className="flex flex-wrap justify-end gap-1">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                            {cls !== "auto_reply" ? <ReplyStoppedSticker /> : null}
                            {!done ? (() => { const w = replyWait(m.receivedAt ?? m.createdAt); return <Badge variant={w.level === "red" ? "danger" : w.level === "amber" ? "warning" : "muted"}>{w.label}</Badge>; })() : null}
                            {done ? <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />منجز</Badge> : null}
                            {(m as any).archivedAt && box === "archive" ? <Badge variant="muted"><Archive className="size-3" aria-hidden />مؤرشف</Badge> : null}
                            {(m as any).trashedAt && box === "trash" ? <Badge variant="danger"><Trash2 className="size-3" aria-hidden />في السلة</Badge> : null}
                          </span>
                        </div>
                      </div>

                      <h2 className="mt-2 text-base font-extrabold leading-relaxed" dir="auto">{m.subject || "(بلا موضوع)"}</h2>

                      {/* The customer's words: full height, comfortable measure,
                          no inner scroll trap. */}
                      <div
                        className="mt-3 max-w-[72ch] rounded-[22px] border border-primary/15 bg-gradient-to-b from-primary/[0.04] to-muted/20 px-5 py-4 text-[15px] leading-[1.9] [&_a]:text-primary [&_a]:underline [&_p]:my-1.5"
                        dir="auto"
                        dangerouslySetInnerHTML={{ __html: toSafeEmailHtml(m.body || "") || "<span style='color:#999'>لا محتوى</span>" }}
                      />

                      {Array.isArray((m as any).attachments) && (m as any).attachments.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {((m as any).attachments as any[]).map((a, i) =>
                            a?.attachmentId && a?.receivingId ? (
                              <a key={i}
                                href={`/api/inbound/attachment?rid=${encodeURIComponent(a.receivingId)}&aid=${encodeURIComponent(a.attachmentId)}`}
                                target="_blank" rel="noreferrer"
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border/70 bg-background/60 px-2.5 text-xs transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                                <Paperclip className="size-3.5 shrink-0" aria-hidden />
                                <span className="max-w-[180px] truncate" dir="auto">{a.filename || "مرفق"}</span>
                                {a.size ? <span className="text-muted-foreground">({fmtSize(a.size)})</span> : null}
                              </a>
                            ) : null,
                          )}
                        </div>
                      ) : null}

                      {safety.warning ? (
                        <div role="note" className={cn("mt-3 flex max-w-[72ch] items-start gap-2 rounded-xl border px-3 py-2.5 text-[13px] leading-relaxed",
                          cls === "requested_stop" ? "border-destructive/40 bg-destructive/[0.06] text-destructive" : "border-amber-500/40 bg-amber-500/[0.06]")}>
                          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                          <span>{safety.warning}</span>
                        </div>
                      ) : null}
                      {(m as any).claudeNote ? (
                        <div className="mt-3 flex max-w-[72ch] items-start gap-2 rounded-xl border border-primary/25 bg-primary/[0.05] px-3 py-2.5 text-[13px] leading-relaxed">
                          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                          <span><span className="font-bold text-primary">اقتراح الذكاء الاصطناعي: </span>{(m as any).claudeNote}</span>
                        </div>
                      ) : null}

                      {/* Quiet context under the message: thread + opportunity */}
                      <div className="mt-4 space-y-2 border-t border-border/60 pt-3 text-[13px] leading-relaxed text-muted-foreground">
                        {m.inReplyTo ? (
                          <p>
                            رداً على رسالتنا: <span className="font-semibold text-foreground" dir="auto">{m.inReplyTo.subject}</span>
                            {m.inReplyTo.sentAt ? <span> · أُرسلت {formatDateTime(m.inReplyTo.sentAt)}</span> : null}
                          </p>
                        ) : null}
                        {m.opportunity ? (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <span className="inline-flex items-center gap-1.5">
                              <Target className="size-3.5 shrink-0 text-primary" aria-hidden />
                              <span className="font-semibold text-foreground">{opportunityDisplayName(m.opportunity as any)}</span>
                              <OpportunityStatusBadge status={m.opportunity.status} />
                            </span>
                            {m.opportunity.campaign ? (
                              <span className="inline-flex items-center gap-1"><Megaphone className="size-3.5" aria-hidden />{m.opportunity.campaign.name}</span>
                            ) : null}
                            {m.opportunity.nextAction ? (
                              <span className="inline-flex items-center gap-1 text-primary"><Sparkles className="size-3.5" aria-hidden />{displayNextAction(m.opportunity.nextAction)}</span>
                            ) : null}
                            <OpportunityContext
                              compact
                              createdAt={(m.opportunity as any).createdAt}
                              round={roundForDate((m.opportunity as any).createdAt, briefingBounds)}
                              source={(m.company as any)?.discoverySource || null}
                            />
                          </div>
                        ) : (
                          <p>هالرد مو مربوط بفرصة.</p>
                        )}
                      </div>
                    </div>

                    {/* ── 2) Decision panel: after the message on mobile,
                           sticky side rail on desktop ── */}
                    <aside aria-label="إجراءات هذا الرد"
                      className="border-t border-border/70 bg-gradient-to-b from-primary/[0.05] to-muted/[0.14] p-4 pb-24 sm:p-5 sm:pb-24 lg:pb-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:border-s lg:border-t-0">
                      <div className="space-y-4">
                        {box === "inbox" ? (
                          <>
                            <Step n={1} title="نية الرد">
                              <IntentCorrect id={m.id} intent={replyIntent} intentSource={(m as any).replyIntentSource ?? null} />
                            </Step>
                            {safety.canReply ? (
                              <Step n={2} title="الرد الجاهز">
                                <SavedReplies replies={savedReplies as any} intent={replyIntent} draftInitial={draftInitial} />
                                <div className="mt-2.5">
                                  <DraftEditor mode="create"
                                    initial={{ ...draftInitial, body: (m as any).suggestedReply ?? undefined }}
                                    trigger={
                                      <Button size="sm" variant="outline" className="min-h-11 w-full">
                                        <Reply className="size-4" aria-hidden />
                                        {(m as any).suggestedReply ? "اكتب ردك (فيه اقتراح جاهز)" : "اكتب ردك بنفسك"}
                                      </Button>
                                    } />
                                </div>
                              </Step>
                            ) : null}
                            <Step n={3} title="الخطوة التالية">
                              <NextStep id={m.id} />
                            </Step>
                            {m.opportunityId && m.opportunity ? (
                              <Step n={4} title="مرحلة الفرصة">
                                <StageMove opportunityId={m.opportunityId} status={m.opportunity.status} />
                              </Step>
                            ) : null}
                            <Step n={5} title="تواصل مباشر">
                              {intl ? (
                                <div className="flex flex-wrap gap-1.5">
                                  <Button asChild size="sm" variant="outline" className="min-h-11 flex-1">
                                    <a href={`tel:+${intl}`}><Phone className="size-4" aria-hidden />اتصال</a>
                                  </Button>
                                  <Button asChild size="sm" variant="outline" className="min-h-11 flex-1">
                                    <a href={`https://wa.me/${intl}`} target="_blank" rel="noreferrer">
                                      <MessageCircle className="size-4" aria-hidden />واتساب
                                    </a>
                                  </Button>
                                </div>
                              ) : (
                                <p className="text-[13px] leading-relaxed text-muted-foreground">ما فيه رقم جوال مسجل لهالعميل المحتمل.</p>
                              )}
                              {phone ? <p className="mt-1.5 text-xs text-muted-foreground" dir="ltr">{phone}</p> : null}
                            </Step>
                          </>
                        ) : null}

                        {/* Manage this reply */}
                        <section className="border-t border-border/60 pt-4" aria-label="إدارة الرد">
                          <h3 className="mb-2 text-sm font-extrabold">إدارة الرد</h3>
                          <div className="flex flex-wrap gap-1.5">
                            {box === "inbox" ? (
                              <>
                                <form action={setInboxDoneAction}>
                                  <input type="hidden" name="id" value={m.id} />
                                  <input type="hidden" name="done" value={done ? "0" : "1"} />
                                  <Button type="submit" size="sm" variant="outline" className="min-h-11">
                                    {done ? <><Undo2 className="size-4" aria-hidden />إعادة فتح</> : <><CheckCircle2 className="size-4" aria-hidden />تعليم كمنجز</>}
                                  </Button>
                                </form>
                                <form action={archiveInboxAction}>
                                  <input type="hidden" name="id" value={m.id} />
                                  <Button type="submit" size="sm" variant="outline" className="min-h-11"><Archive className="size-4" aria-hidden />أرشفة</Button>
                                </form>
                                <form action={trashInboxAction}>
                                  <input type="hidden" name="id" value={m.id} />
                                  <Button type="submit" size="sm" variant="ghost" className="min-h-11 text-destructive"><Trash2 className="size-4" aria-hidden />نقل للسلة</Button>
                                </form>
                              </>
                            ) : box === "archive" ? (
                              <>
                                <form action={restoreFromArchiveAction}>
                                  <input type="hidden" name="id" value={m.id} />
                                  <Button type="submit" size="sm" className="min-h-11"><ArchiveRestore className="size-4" aria-hidden />إعادة لردود العملاء</Button>
                                </form>
                                <form action={trashInboxAction}>
                                  <input type="hidden" name="id" value={m.id} />
                                  <Button type="submit" size="sm" variant="ghost" className="min-h-11 text-destructive"><Trash2 className="size-4" aria-hidden />نقل للسلة</Button>
                                </form>
                              </>
                            ) : (
                              <>
                                <form action={restoreFromTrashAction}>
                                  <input type="hidden" name="id" value={m.id} />
                                  <Button type="submit" size="sm" className="min-h-11"><RotateCcw className="size-4" aria-hidden />استعادة لردود العملاء</Button>
                                </form>
                                <ConfirmAction
                                  action={deleteInboxPermanentlyAction}
                                  fields={{ id: m.id }}
                                  title="حذف هذا الرد نهائياً"
                                  consequence="سيُحذف الرد من السلة نهائياً ولا يمكن استرجاعه. الفرصة والعميل المحتمل لا يتأثران."
                                  confirmLabel="نعم، احذف نهائياً"
                                  variant="destructive"
                                  trigger={<Button type="button" size="sm" variant="outline" className="min-h-11 text-destructive"><Trash2 className="size-4" aria-hidden />حذف نهائي</Button>}
                                />
                              </>
                            )}
                          </div>
                          {box === "inbox" ? (
                            <form action={reclassifyInboxAction} className="mt-3 space-y-2">
                              <input type="hidden" name="id" value={m.id} />
                              <div className="flex flex-wrap items-end gap-2">
                                <div className="min-w-0 flex-1">
                                  <Field label="تصنيف الرد" htmlFor={`reclass-${m.id}`}>
                                    <Select id={`reclass-${m.id}`} name="classification" defaultValue={cls} className="min-h-11 w-full">
                                      <option value="interested">مهتم</option>
                                      <option value="other">يحتاج مراجعة</option>
                                      <option value="requested_stop">طلب إيقاف المراسلة</option>
                                      <option value="auto_reply">رد آلي</option>
                                    </Select>
                                  </Field>
                                </div>
                                <Button type="submit" size="sm" variant="ghost" className="min-h-11">حفظ التصنيف</Button>
                              </div>
                              <p className="text-xs leading-relaxed text-muted-foreground">تغيير التصنيف لحاله ما يمنع العميل ولا يرسل له شيء.</p>
                            </form>
                          ) : null}
                          {box === "inbox" && m.fromEmail ? (
                            <div className="mt-3 border-t border-destructive/20 pt-3">
                              <ConfirmAction
                                action={suppressAction}
                                fields={{ email: m.fromEmail }}
                                title="إيقاف التواصل مع هذا العنوان"
                                description={m.fromEmail}
                                consequence="لن تصله أي رسائل من المنصة بعدها في أي حملة أو متابعة. هذا قرارك المؤكد بعد قراءة رده — التصنيف وحده لا يمنع تلقائياً."
                                confirmLabel="نعم، أوقف التواصل"
                                variant="destructive"
                                trigger={
                                  <Button type="button" size="sm" variant="outline" className="min-h-11 w-full text-destructive">
                                    <ShieldAlert className="size-4" aria-hidden />إيقاف التواصل نهائياً
                                  </Button>
                                }
                              />
                            </div>
                          ) : null}
                        </section>
                      </div>
                    </aside>
                    </div>

                    {/* Mobile sticky action bar: primary actions only, pinned
                        above the bottom nav while this card is on screen.
                        The message column carries bottom padding so nothing
                        hides underneath it. */}
                    {box === "inbox" ? (
                      <div className="sticky bottom-[4.75rem] z-20 col-span-full mx-3 mb-3 flex items-center gap-1.5 rounded-[22px] border border-border bg-card/95 p-1.5 shadow-lg backdrop-blur lg:hidden"
                        role="group" aria-label="إجراءات سريعة لهذا الرد">
                        {safety.canReply ? (
                          <DraftEditor mode="create"
                            initial={{ ...draftInitial, body: (m as any).suggestedReply ?? undefined }}
                            trigger={<Button size="sm" className="min-h-11 flex-1"><Reply className="size-4" aria-hidden />ردّ</Button>} />
                        ) : null}
                        {intl ? (
                          <>
                            <Button asChild size="sm" variant="outline" className="min-h-11 flex-1">
                              <a href={`tel:+${intl}`} aria-label={`اتصال بـ ${name}`}><Phone className="size-4" aria-hidden />اتصال</a>
                            </Button>
                            <Button asChild size="sm" variant="outline" className="min-h-11 flex-1">
                              <a href={`https://wa.me/${intl}`} target="_blank" rel="noreferrer" aria-label={`واتساب ${name}`}>
                                <MessageCircle className="size-4" aria-hidden />واتساب
                              </a>
                            </Button>
                          </>
                        ) : null}
                        <form action={setInboxDoneAction} className="flex-1">
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="done" value={done ? "0" : "1"} />
                          <Button type="submit" size="sm" variant="outline" className="min-h-11 w-full">
                            {done ? <><Undo2 className="size-4" aria-hidden />فتح</> : <><CheckCircle2 className="size-4" aria-hidden />منجز</>}
                          </Button>
                        </form>
                      </div>
                    ) : null}
                  </article>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<InboxIcon className="size-6" />}
          title={box === "archive" ? "الأرشيف فارغ" : box === "trash" ? "السلة فارغة" : filtered ? "ما فيه ردود تطابق بحثك" : "ما جاءت ردود للحين"}
          description={filtered
            ? "جرّب كلمة ثانية، أو امسح التصفية وشف كل الردود."
            : box === "inbox"
              ? "إذا رد عميل يظهر رده هنا، وتوقف المتابعة التلقائية عنه."
              : "ما فيه شيء هنا للحين."}
          action={filtered ? (
            <Button asChild variant="outline" className="min-h-11">
              <Link href={box === "inbox" ? "/inbox" : `/inbox?box=${box}`}>مسح التصفية</Link>
            </Button>
          ) : undefined}
        />
      )}

      {!detail ? <Pagination total={total} page={clampPage(page, total, PAGE_SIZE)} pageSize={PAGE_SIZE} basePath="/inbox"
        params={{ class: searchParams.class, q: q || undefined, state: state !== "all" ? state : undefined, box: box !== "inbox" ? box : undefined, intent: intent !== "all" ? intent : undefined, stage: stage !== "all" ? stage : undefined }} /> : null}

      {/* Saved-replies library management lives below the work, not above it */}
      {!detail ? (
        <div className="mt-8">
          <SavedRepliesManager replies={savedReplies as any} />
        </div>
      ) : null}
    </div>
  );
}
