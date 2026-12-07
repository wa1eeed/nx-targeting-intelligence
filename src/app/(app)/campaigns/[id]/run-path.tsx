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

  const prompt = `شغّل حملة «${campaignName}» في NX Targeting عبر أدوات MCP:
١) اقرأ سياق العمل والحملة والمهام المعلّقة.
٢) اكتشف شركات جديدة مطابقة لمعايير هذه الحملة — لا تسجّل شركة بلا وسيلة تواصل، وسجّل كل القنوات (أرقام/إيميلات) في بطاقة الشركة.
٣) أهّل الفرص الحقيقية فقط (درجة التأهيل ≥ ${minQualification})، واضبط معيار التأهيل (الاحتياج/الاستبعاد) لكل شركة.
٤) تحقّق من البريد الرسمي للمؤهّلين، وجهّز مسودّات مخصّصة بالعربية (لا ترسل — الإرسال باعتماد المدير).
٥) انشر موجزاً بالنتائج والعوائق.`;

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
    { done: true, icon: Sparkles, title: "عرّفت الحملة", desc: "تعليمات ومعايير الاستهداف جاهزة.", href: `/campaigns/${campaignId}/edit`, hrefLabel: "تعديل" },
    { done: counts.companies > 0, icon: PlayCircle, title: "شغّل الاكتشاف عبر Claude", desc: `اكتُشفت ${counts.companies} شركة.`, prompt: true },
    { done: counts.qualified > 0, icon: Target, title: "راجِع الفرص المؤهّلة", desc: `${counts.qualified} فرصة مؤهّلة.`, href: `/opportunities?campaignId=${campaignId}`, hrefLabel: "عرض الفرص" },
    { done: counts.sent > 0, icon: Mail, title: "اعتمِد وأرسِل المسودّات", desc: counts.sent > 0 ? `أُرسلت ${counts.sent} رسالة.` : `${counts.drafts} مسودّة بانتظار الاعتماد.`, href: `/opportunities?campaignId=${campaignId}`, hrefLabel: "إلى الفرص" },
    { done: counts.replied > 0, icon: Inbox, title: "تابِع الردود", desc: counts.replied > 0 ? `${counts.replied} فرصة ردّت.` : "لا ردود بعد.", href: "/messages", hrefLabel: "صندوق الوارد" },
  ];
  const activeIndex = steps.findIndex((s) => !s.done);

  return (
    <div className="space-y-2">
      {steps.map((s, i) => {
        const Icon = s.icon;
        const active = i === activeIndex;
        return (
          <div
            key={i}
            className={cn(
              "rounded-xl border p-3 transition-colors",
              active ? "border-primary/40 bg-primary/5" : s.done ? "border-border" : "border-border/60",
            )}
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg",
                  s.done ? "bg-emerald-500/15 text-emerald-500" : active ? "grad-bg text-white" : "bg-muted text-muted-foreground",
                )}
              >
                {s.done ? <CheckCircle2 className="size-4" /> : <Icon className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{i + 1}. {s.title}</span>
                  {s.href ? (
                    <Link href={s.href} className="text-xs text-primary hover:underline shrink-0">{s.hrefLabel} ←</Link>
                  ) : null}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.desc}</div>

                {s.prompt ? (
                  <div className="mt-2 rounded-lg border border-border bg-muted/40 p-2.5">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] text-muted-foreground">الصق هذا في محادثة Claude المرتبطة بالموصّل:</span>
                      <button
                        onClick={copy}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] hover:bg-accent transition-colors shrink-0"
                      >
                        {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
                        {copied ? "نُسخ" : "نسخ"}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap text-[11px] leading-relaxed text-foreground/80 font-sans">{prompt}</pre>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
