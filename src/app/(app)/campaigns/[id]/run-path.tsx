"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, Check, PlayCircle, Target, Mail, Inbox, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type Counts = { companies: number; qualified: number; drafts: number; sent: number; replied: number };

export function CampaignRunPath({
  campaignId,
  campaignName,
  minQualification,
  counts,
}: {
  campaignId: string;
  campaignName: string;
  minQualification: number;
  counts: Counts;
}) {
  const [copied, setCopied] = useState(false);

  const prompt = `شغّل حملة «${campaignName}» في iSales عبر أدوات MCP:
1) اقرأ سياق العمل والحملة والمهام المعلّقة.
2) اكتشف عملاء محتملين جدد مطابقة لمعايير هذه الحملة — لا تسجّل عميل محتمل بلا وسيلة تواصل، وسجّل كل القنوات (أرقام/إيميلات) في بطاقة العميل المحتمل.
3) أهّل الفرص الحقيقية فقط (درجة التأهيل ≥ ${minQualification})، واضبط معيار التأهيل (الاحتياج/الاستبعاد) لكل عميل محتمل.
4) تحقّق من البريد الرسمي للمؤهّلين، وجهّز مسودّات مخصّصة بالعربية (لا ترسل — الإرسال باعتماد المدير).
5) انشر موجزاً بالنتائج والعوائق.`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const steps = [
    { done: true, icon: Sparkles, title: "عرفت الحملة", desc: "التعليمات وشروط العملاء المحتملين جاهزة.", href: `/campaigns/${campaignId}/edit`, hrefLabel: "تعديل" },
    { done: counts.companies > 0, icon: PlayCircle, title: "خلي الذكاء الاصطناعي يدور عملاء محتملين", desc: `اكتُشف ${counts.companies} عميل محتمل.`, prompt: true },
    { done: counts.qualified > 0, icon: Target, title: "راجع الفرص المناسبة", desc: `${counts.qualified} فرصة مؤهّلة.`, href: `/opportunities?campaignId=${campaignId}`, hrefLabel: "عرض الفرص" },
    { done: counts.sent > 0, icon: Mail, title: "اعتمد الرسائل وارسلها", desc: counts.sent > 0 ? `أُرسلت ${counts.sent} رسالة.` : `${counts.drafts} مسودّة بانتظار الاعتماد.`, href: `/opportunities?campaignId=${campaignId}`, hrefLabel: "إلى الفرص" },
    { done: counts.replied > 0, icon: Inbox, title: "تابع الردود", desc: counts.replied > 0 ? `${counts.replied} فرصة ردّت.` : "ما جاء رد للحين.", href: "/messages", hrefLabel: "ردود العملاء" },
  ];
  const activeIndex = steps.findIndex((s) => !s.done);
  const doneCount = steps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  return (
    <div>
      {/* progress header */}
      <div className="mb-5 flex items-center gap-3">
        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="absolute inset-y-0 right-0 rounded-full grad-bg transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-xs font-semibold tabular-nums text-muted-foreground shrink-0">{doneCount} من {steps.length}</span>
      </div>

      <ol className="relative">
        {/* spine */}
        <div className="pointer-events-none absolute top-3 bottom-3 right-[17px] w-0.5 bg-gradient-to-b from-emerald-500/40 via-border to-border" />
        {steps.map((s, i) => {
          const Icon = s.icon;
          const active = i === activeIndex;
          return (
            <li key={i} className="relative flex gap-3.5 pb-3 last:pb-0">
              <span
                className={cn(
                  "relative z-10 flex size-9 shrink-0 items-center justify-center rounded-[22px] ring-4 ring-card transition-all",
                  s.done
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : active
                      ? "grad-bg text-white shadow-card"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {s.done ? <CheckCircle2 className="size-4" /> : <Icon className="size-4" />}
                {active ? <span className="absolute inset-0 rounded-[22px] animate-pulse-ring bg-primary/40" /> : null}
              </span>
              <div
                className={cn(
                  "min-w-0 flex-1 rounded-[22px] border p-3.5 transition-colors",
                  active ? "border-primary/30 bg-primary/[0.04]" : s.done ? "border-border/60 bg-card" : "border-border/50 bg-muted/20",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("text-sm font-bold", !s.done && !active && "text-muted-foreground")}>
                    {i + 1}. {s.title}
                  </span>
                  {s.href ? (
                    <Link href={s.href} className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:gap-1.5 transition-all shrink-0">
                      {s.hrefLabel} <span>←</span>
                    </Link>
                  ) : null}
                </div>
                <div className="text-xs text-muted-foreground mt-1">{s.desc}</div>

                {s.prompt ? (
                  <div className="mt-2.5 overflow-hidden rounded-[22px] border border-border/70 bg-background/60">
                    <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted/40 px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Sparkles className="size-3 text-primary" />نص جاهز، الصقه في محادثة الذكاء الاصطناعي
                      </span>
                      <button
                        onClick={copy}
                        className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors shrink-0 press"
                      >
                        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                        {copied ? "نُسخ" : "نسخ"}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap px-3 py-2.5 text-xs leading-relaxed text-foreground/75 font-sans">{prompt}</pre>
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
