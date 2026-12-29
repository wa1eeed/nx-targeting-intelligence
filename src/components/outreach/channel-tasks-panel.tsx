import Link from "next/link";
import { ListTodo } from "lucide-react";
import { listChannelTasks, CHANNEL_TASK_LABEL } from "@/lib/services/channel-tasks";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ChannelTaskList, type ChannelTaskItem } from "./channel-tasks";

/** Channel tasks panel (followups): today's call / manual-WhatsApp /
 *  LinkedIn work first (overdue → today → upcoming), with channel + status
 *  filters whose counts match the list. WhatsApp stays manual (wa.me). */

const CHANNEL_FILTERS = [
  { key: "", label: "كل القنوات" },
  { key: "call", label: "اتصال" },
  { key: "whatsapp", label: "واتساب يدوي" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "reply_followup", label: "متابعة رد" },
  { key: "meeting_reminder", label: "تذكير اجتماع" },
  { key: "number_search", label: "بحث عن رقم" },
  { key: "other", label: "أخرى" },
];
const STATUS_FILTERS = [
  { key: "open", label: "المفتوحة" },
  { key: "done", label: "المنجزة" },
  { key: "cancelled", label: "الملغاة" },
];

export async function ChannelTasksPanel({ channel = "", status = "open", baseParams = {} }: {
  channel?: string; status?: string; baseParams?: Record<string, string | undefined>;
}) {
  const st = STATUS_FILTERS.some((s) => s.key === status) ? status : "open";
  const ch = CHANNEL_FILTERS.some((c) => c.key === channel) ? channel : "";
  const [openRows, doneRows, cancelledRows] = await Promise.all([
    listChannelTasks({ take: 200 }).then((r) => r.filter((t: any) => t.status === "pending" || t.status === "snoozed")).catch(() => []),
    listChannelTasks({ status: "done", take: 100 }).catch(() => []),
    listChannelTasks({ status: "cancelled", take: 100 }).catch(() => []),
  ]);
  const byStatus: Record<string, any[]> = { open: openRows, done: doneRows, cancelled: cancelledRows };
  const matchChannel = (t: any) =>
    !ch ? true : ch === "other" ? !["call", "whatsapp", "linkedin", "reply_followup", "meeting_reminder", "number_search"].includes(t.channel) : t.channel === ch;
  const rows = byStatus[st].filter(matchChannel);
  const now = Date.now();
  const endToday = (() => { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); })();
  const overdue = openRows.filter((t: any) => t.overdue).length;
  const today = openRows.filter((t: any) => !t.overdue && new Date(t.dueAt).getTime() <= endToday).length;
  const upcoming = openRows.length - overdue - today;

  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(baseParams)) if (v) p.set(k, v);
    p.set("taskChannel", patch.taskChannel ?? ch);
    p.set("taskStatus", patch.taskStatus ?? st);
    if (!p.get("taskChannel")) p.delete("taskChannel");
    if (p.get("taskStatus") === "open") p.delete("taskStatus");
    const s = p.toString();
    return `/followups${s ? `?${s}` : ""}`;
  };
  const chip = (on: boolean) => cn(
    "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
    on ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:border-primary/40 hover:text-primary");

  const items: ChannelTaskItem[] = rows.map((t: any) => ({
    id: t.id, channel: t.channel, label: t.label ?? CHANNEL_TASK_LABEL[t.channel] ?? t.channel,
    title: t.title, instructions: t.instructions ?? "", status: t.status,
    dueAt: new Date(t.dueAt).toISOString(), snoozedUntil: t.snoozedUntil ? new Date(t.snoozedUntil).toISOString() : null,
    overdue: !!t.overdue, companyId: t.companyId, companyName: t.companyName,
    opportunityId: t.opportunityId, phone: t.phone, actionLink: t.actionLink,
    result: t.result, cancelReason: t.cancelReason,
  }));

  return (
    <section aria-label="مهام القنوات" className="mb-4 rounded-2xl border border-border/70 bg-card p-4 card-elev">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <ListTodo className="size-5 text-primary" aria-hidden />
        <h2 className="text-base font-extrabold">مهام القنوات — شغلك أنت اليوم</h2>
        <Badge variant="muted" className="ms-auto tabular-nums">{openRows.length} مفتوحة</Badge>
      </div>
      <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
        اتصال وواتساب يدوي وLinkedIn بنص جاهز تنسخه أو تفتحه برابط — ما يُرسل شيء من نفسه.
        ردّ العميل أو حجزه أو إيقاف شركته يلغي مهامها المفتوحة تلقائياً.
      </p>
      <dl className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-destructive/[0.06] px-2 py-2"><dt className="text-xs font-bold text-destructive">متأخرة</dt><dd className="text-lg font-extrabold tabular-nums">{overdue}</dd></div>
        <div className="rounded-xl bg-amber-500/10 px-2 py-2"><dt className="text-xs font-bold text-amber-800 dark:text-amber-300">مستحقة اليوم</dt><dd className="text-lg font-extrabold tabular-nums">{today}</dd></div>
        <div className="rounded-xl bg-muted/50 px-2 py-2"><dt className="text-xs font-bold text-muted-foreground">قادمة</dt><dd className="text-lg font-extrabold tabular-nums">{upcoming}</dd></div>
      </dl>

      <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="تصفية حسب القناة">
        {CHANNEL_FILTERS.map((c) => {
          const n = byStatus[st].filter((t: any) => (c.key === "" ? true : c.key === "other"
            ? !["call", "whatsapp", "linkedin", "reply_followup", "meeting_reminder", "number_search"].includes(t.channel)
            : t.channel === c.key)).length;
          return (
            <Link key={c.key || "all"} href={href({ taskChannel: c.key })} scroll={false} aria-current={ch === c.key ? "page" : undefined} className={chip(ch === c.key)}>
              {c.label}<span className={cn("rounded-full px-1.5 text-xs tabular-nums", ch === c.key ? "bg-white/20" : "bg-muted")}>{n}</span>
            </Link>
          );
        })}
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="تصفية حسب الحالة">
        {STATUS_FILTERS.map((s) => (
          <Link key={s.key} href={href({ taskStatus: s.key })} scroll={false} aria-current={st === s.key ? "page" : undefined} className={chip(st === s.key)}>
            {s.label}<span className={cn("rounded-full px-1.5 text-xs tabular-nums", st === s.key ? "bg-white/20" : "bg-muted")}>{byStatus[s.key].filter(matchChannel).length}</span>
          </Link>
        ))}
      </div>

      {items.length ? <ChannelTaskList tasks={items} /> : (
        <p className="rounded-xl bg-muted/40 px-4 py-3 text-sm leading-relaxed" role="status">
          {st === "open"
            ? ch ? `ما فيه مهام ${CHANNEL_FILTERS.find((c) => c.key === ch)?.label} مفتوحة الحين. أول ما يشتغل مسار فيه خطوة من هذي القناة، بتظهر مهمتها هنا بنصها الجاهز.`
              : "ما فيه مهام قنوات مفتوحة — خلصت شغل اليوم. المهام الجديدة تظهر هنا أول ما تنشأ من مسار أو رد أو عميل ساخن."
            : st === "done" ? "ما فيه مهام منجزة في هذي التصفية بعد." : "ما فيه مهام ملغاة في هذي التصفية."}
        </p>
      )}
    </section>
  );
}
