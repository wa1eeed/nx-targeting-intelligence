"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Phone, MessageCircle, Linkedin, MailCheck, CalendarClock, Sprout, Zap, CornerUpLeft,
  CheckCircle2, Clock3, XCircle, Copy, Check, Building2, Target, AlertTriangle,
} from "lucide-react";
import { completeChannelTaskAction, snoozeChannelTaskAction, cancelChannelTaskAction } from "@/lib/actions/growth-complete";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Today's channel tasks (call / manual WhatsApp / LinkedIn + the rest):
 *  ready text to copy, manual action link, complete / snooze / cancel with
 *  a clear due state. Nothing here sends — the owner acts himself. */

export type ChannelTaskItem = {
  id: string; channel: string; label: string; title: string; instructions: string;
  status: string; dueAt: string; snoozedUntil: string | null; overdue: boolean;
  companyId: string | null; companyName: string | null; opportunityId: string | null;
  phone: string | null; actionLink: string | null; result: string | null; cancelReason: string | null;
};

const ICON: Record<string, any> = {
  call: Phone, whatsapp: MessageCircle, linkedin: Linkedin, email_review: MailCheck,
  meeting_reminder: CalendarClock, nurture: Sprout, trigger: Zap, reply_followup: CornerUpLeft,
};

function dueLabel(t: ChannelTaskItem): { text: string; tone: string } {
  const due = new Date(t.dueAt);
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { timeZone: "Asia/Riyadh", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(d);
  const today = dayKey(now);
  const tomorrow = dayKey(new Date(now.getTime() + 86400000));
  const when = `${fmt.format(due)} (الرياض)`;
  if (t.status === "done") return { text: "منجزة", tone: "text-emerald-700 dark:text-emerald-300" };
  if (t.status === "cancelled") return { text: "ملغاة", tone: "text-muted-foreground" };
  if (t.status === "snoozed") return { text: `مؤجلة إلى ${when}`, tone: "text-amber-800 dark:text-amber-300" };
  if (t.overdue) return { text: `متأخرة — كان موعدها ${when}`, tone: "text-destructive" };
  if (dayKey(due) === today) return { text: `مستحقة اليوم — ${when}`, tone: "text-amber-800 dark:text-amber-300" };
  if (dayKey(due) === tomorrow) return { text: `موعدها بكرة — ${when}`, tone: "text-muted-foreground" };
  return { text: `موعدها ${when}`, tone: "text-muted-foreground" };
}

function snoozeOptions(): { label: string; until: Date }[] {
  const now = new Date();
  const tomorrow9 = new Date(now); tomorrow9.setDate(tomorrow9.getDate() + 1); tomorrow9.setHours(9, 0, 0, 0);
  const in3 = new Date(now); in3.setDate(in3.getDate() + 3); in3.setHours(9, 0, 0, 0);
  return [
    { label: "بعد ساعة", until: new Date(now.getTime() + 3600000) },
    { label: "بكرة 9 صباحاً", until: tomorrow9 },
    { label: "بعد 3 أيام 9 صباحاً", until: in3 },
  ];
}

function TaskCard({ t }: { t: ChannelTaskItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState("");
  const [customUntil, setCustomUntil] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const Icon = ICON[t.channel] ?? CalendarClock;
  const due = dueLabel(t);
  const open = t.status === "pending" || t.status === "snoozed";

  const run = (fn: () => Promise<any>, okText: string) =>
    start(async () => {
      setMsg(null);
      try {
        const r = await fn();
        if (r?.ok === false) setMsg({ ok: false, text: r.error ?? "ما تمت العملية — حدّث الصفحة وحاول مرة ثانية." });
        else { setMsg({ ok: true, text: okText }); router.refresh(); }
      } catch { setMsg({ ok: false, text: "تعذّرت العملية — حدّث الصفحة وحاول مرة ثانية." }); }
    });
  const fd = (extra: Record<string, string>) => { const f = new FormData(); f.set("id", t.id); for (const [k, v] of Object.entries(extra)) f.set(k, v); return f; };

  return (
    <li className={cn("rounded-xl border p-3", t.overdue && open ? "border-destructive/40 bg-destructive/[0.03]" : "border-border/70")}>
      <div className="flex flex-wrap items-start gap-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-primary">{t.label}</span>
            <span className={cn("inline-flex items-center gap-1 text-xs font-bold", due.tone)}>
              {t.overdue && open ? <AlertTriangle className="size-3.5" aria-hidden /> : <Clock3 className="size-3.5" aria-hidden />}{due.text}
            </span>
          </div>
          <p className="mt-0.5 font-bold leading-snug">{t.title}</p>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {t.companyId ? (
              <Link href={`/targeting/${t.companyId}`} className="inline-flex min-h-6 items-center gap-1 font-semibold hover:text-primary"><Building2 className="size-3.5" aria-hidden />{t.companyName ?? "الشركة"}</Link>
            ) : t.companyName ? <span>{t.companyName}</span> : null}
            {t.opportunityId ? (
              <Link href={`/opportunities/${t.opportunityId}`} className="inline-flex min-h-6 items-center gap-1 font-semibold hover:text-primary"><Target className="size-3.5" aria-hidden />الفرصة</Link>
            ) : null}
            {t.phone ? <span dir="ltr" className="tabular-nums">{t.phone}</span> : null}
          </div>
        </div>
      </div>

      {t.instructions ? (
        <div className="mt-2 rounded-lg bg-muted/40 px-3 py-2">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted-foreground">النص الجاهز — راجعه وعدّله قبل ما ترسله بنفسك</span>
            <button type="button" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-bold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              onClick={async () => { try { await navigator.clipboard.writeText(t.instructions); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {} }}>
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{copied ? "نُسخ" : "نسخ النص"}
            </button>
          </div>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed" dir="auto">{t.instructions}</p>
        </div>
      ) : null}

      {t.status === "done" && t.result ? <p className="mt-2 text-[13px]"><b>النتيجة:</b> {t.result}</p> : null}
      {t.status === "cancelled" && t.cancelReason ? <p className="mt-2 text-[13px] text-muted-foreground"><b>سبب الإلغاء:</b> {t.cancelReason}</p> : null}
      {msg ? <p role={msg.ok ? "status" : "alert"} className={cn("mt-2 rounded-lg px-3 py-2 text-[13px] font-semibold", msg.ok ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "bg-destructive/10 text-destructive")}>{msg.text}</p> : null}

      {open ? (
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap items-end gap-2">
            {t.actionLink ? (
              <a href={t.actionLink} target={t.channel === "whatsapp" ? "_blank" : undefined} rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                <Icon className="size-4" aria-hidden />
                {t.channel === "call" ? "اتصل الحين" : t.channel === "whatsapp" ? "افتح واتساب بالنص الجاهز" : "افتح الرابط"}
              </a>
            ) : t.channel === "linkedin" ? (
              <span className="inline-flex min-h-11 items-center rounded-xl border border-dashed border-border px-3 text-xs text-muted-foreground">انسخ النص وتواصل من LinkedIn بنفسك</span>
            ) : null}
            <div className="min-w-0 flex-1 sm:max-w-xs">
              <Field label="نتيجة المهمة (اختياري)" htmlFor={`result-${t.id}`}>
                <Input id={`result-${t.id}`} value={result} onChange={(e) => setResult(e.target.value)} placeholder="مثال: كلمته ووافق على مكالمة" className="min-h-11" />
              </Field>
            </div>
            <Button type="button" variant="outline" className="min-h-11" disabled={pending}
              onClick={() => run(() => completeChannelTaskAction(fd({ result })), "تمت — أُنجزت المهمة وسُجلت على خط الشركة الزمني.")}>
              <CheckCircle2 className="size-4" aria-hidden />إكمال
            </Button>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <span className="inline-flex min-h-11 items-center text-xs font-bold text-muted-foreground">تأجيل:</span>
            {snoozeOptions().map((o) => (
              <Button key={o.label} type="button" variant="ghost" size="sm" className="min-h-11 border border-border" disabled={pending}
                onClick={() => run(() => snoozeChannelTaskAction(fd({ until: o.until.toISOString() })), `أُجلت إلى ${o.label}.`)}>
                <Clock3 className="size-4" aria-hidden />{o.label}
              </Button>
            ))}
            <div className="min-w-0">
              <Field label="أو وقت محدد" htmlFor={`until-${t.id}`}>
                <Input id={`until-${t.id}`} type="datetime-local" value={customUntil} onChange={(e) => setCustomUntil(e.target.value)} className="min-h-11" />
              </Field>
            </div>
            <Button type="button" variant="ghost" size="sm" className="min-h-11 border border-border" disabled={pending || !customUntil}
              onClick={() => run(() => snoozeChannelTaskAction(fd({ until: new Date(customUntil).toISOString() })), "أُجلت للوقت المحدد.")}>
              تأجيل للوقت
            </Button>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 sm:max-w-xs">
              <Field label="سبب الإلغاء (اختياري)" htmlFor={`cancel-${t.id}`}>
                <Input id={`cancel-${t.id}`} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="مثال: ردّ علينا بالبريد" className="min-h-11" />
              </Field>
            </div>
            <Button type="button" variant="ghost" size="sm" className="min-h-11 text-destructive" disabled={pending}
              onClick={() => run(() => cancelChannelTaskAction(fd({ reason: cancelReason })), "أُلغيت المهمة.")}>
              <XCircle className="size-4" aria-hidden />إلغاء المهمة
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function ChannelTaskList({ tasks }: { tasks: ChannelTaskItem[] }) {
  if (!tasks.length) return null;
  return <ul className="grid gap-2 xl:grid-cols-2">{tasks.map((t) => <TaskCard key={t.id} t={t} />)}</ul>;
}
