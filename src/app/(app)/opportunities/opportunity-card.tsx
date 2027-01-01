import * as React from "react";
import Link from "next/link";
import { EntityCard } from "@/components/ui/entity-card";
import { OpportunityStatusBadge, priorityLabel } from "@/lib/labels";
import { opportunityDisplayName } from "@/lib/opportunity-display";
import { ContactChannelIcons } from "@/components/outreach/contact-channel-icons";
import { ReplyStoppedSticker } from "@/components/outreach/reply-stopped-sticker";
import { isReplyStopped } from "@/lib/reply-stopped";
import { formatMoney } from "@/lib/utils";

/**
 * The ONE opportunity card (owner UX standard, 2026-12-29).
 * The card represents the OPPORTUNITY: short display name as title, its
 * stage as the single badge in the end zone, and its data as labelled
 * columns with fixed widths (value · priority/qualification · follow-up)
 * so a wide list reads as one quiet table instead of a short line stuck
 * to the start edge with dead space after it. The COMPANY is context
 * only: one secondary line whose name links to the company page. Whole
 * card opens the opportunity; the company link and inner actions sit
 * above the stretched link. On narrow cards (mobile, half-width panels)
 * EntityCard stacks the same columns as a divided grid.
 */
export type OpportunityCardData = {
  id: string;
  need?: string | null;
  product?: string | null;
  dealProduct?: string | null;
  status: string;
  journeyStatus?: string | null;
  priority: string;
  estimatedValue?: number | null;
  currency?: string | null;
  qualificationScore?: number | null;
  companyId?: string | null;
  company?: {
    nameAr?: string | null;
    nameEn?: string | null;
    city?: string | null;
    sector?: string | null;
    email?: string | null; salesEmail?: string | null; procurementEmail?: string | null; adminEmail?: string | null;
    whatsapp?: string | null; phone?: string | null; mobile?: string | null; website?: string | null;
  } | null;
};

/** Stage progress dots (owner touch 2026-12-31): honest current stage
 *  from the opportunity status — مستهدفة قبل أي إرسال، بانتظار الرد بعد
 *  التواصل، رد وارد من أول رد، اجتماع، مغلقة — نفس تسمية شارة الحالة. */
const STAGE_DOTS = ["جديدة", "تم التواصل", "رد وارد", "اجتماع", "مغلقة"];
const STAGE_INDEX: Record<string, number> = {
  New: 0, Qualified: 0, Contacted: 1, Replied: 2, Meeting: 3, Quote: 3, Won: 4, Lost: 4, OnHold: 1,
};
function StageDots({ status }: { status: string }) {
  const current = STAGE_INDEX[status] ?? 0;
  return (
    <span className="inline-flex items-center gap-1.5" role="img" aria-label={`المرحلة: ${STAGE_DOTS[current]}`}>
      {STAGE_DOTS.map((label, i) => (
        <span key={label} title={label} aria-hidden className={`size-2 rounded-full ${i < current ? "bg-[#046077]/50" : i === current ? "bg-[#046077] ring-2 ring-[#046077]/30" : "bg-muted-foreground/25"}`} />
      ))}
      <span className="ms-1 text-xs font-bold text-muted-foreground">{STAGE_DOTS[current]}</span>
    </span>
  );
}

const priorityAccent: Record<string, string> = {
  Urgent: "bg-destructive",
  High: "bg-amber-500",
};

export function OpportunityCard({
  o,
  meta,
  nextStep,
  actions,
  hideCompany = false,
}: {
  o: OpportunityCardData;
  /** Extra context items under the title (e.g. campaign name, sent counts). */
  meta?: React.ReactNode[];
  nextStep?: React.ReactNode;
  actions?: React.ReactNode;
  /** On the company page itself the company line is redundant. */
  hideCompany?: boolean;
}) {
  const name = opportunityDisplayName(o);
  const companyName = o.company?.nameAr || o.company?.nameEn || null;
  const companyExtra = o.company?.city || o.company?.sector || null;
  const urgent = o.priority === "Urgent";
  const high = o.priority === "High";

  return (
    <EntityCard
      className="rounded-[22px] shadow-sm hover:border-primary/30"
      href={`/opportunities/${o.id}`}
      ariaLabel={`فتح الفرصة: ${name}`}
      accentClassName={priorityAccent[o.priority]}
      title={name}
      badge={<OpportunityStatusBadge status={o.status} />}
      context={
        hideCompany ? undefined : companyName ? (
          <>
            {o.companyId ? (
              <Link
                href={`/targeting/${o.companyId}`}
                className="pointer-events-auto relative z-10 font-medium hover:text-primary hover:underline"
              >
                {companyName}
              </Link>
            ) : (
              companyName
            )}
            {companyExtra ? ` · ${companyExtra}` : null}
            {o.company ? <span className="ms-2 inline-flex align-middle"><ContactChannelIcons company={o.company} /></span> : null}
          </>
        ) : (
          "—"
        )
      }
      meta={[...(meta ?? []), <StageDots key="stage-dots" status={o.status} />, ...(isReplyStopped(o) ? [<ReplyStoppedSticker key="reply-stopped" />] : [])]}
      stats={[
        {
          label: "القيمة التقديرية",
          size: "md",
          value: o.estimatedValue ? (
            <span className="money">{formatMoney(o.estimatedValue, o.currency)}</span>
          ) : (
            <span className="font-semibold text-amber-800 dark:text-amber-300">بدون قيمة</span>
          ),
        },
        {
          label: "الأولوية والتأهيل",
          size: "lg",
          value: (
            <>
              <span className={urgent ? "text-destructive" : high ? "text-amber-800 dark:text-amber-300" : undefined}>
                {priorityLabel[o.priority] ?? o.priority}
              </span>
              {o.qualificationScore != null ? (
                <span className="font-medium text-muted-foreground"> · تأهيل {o.qualificationScore}%</span>
              ) : null}
            </>
          ),
        },
        {
          label: "المتابعة",
          size: "xl",
          span: true,
          value: nextStep ?? (
            <span className="font-semibold text-amber-800 dark:text-amber-300">ما حددت خطوة جاية</span>
          ),
        },
      ]}
      actions={actions}
    />
  );
}
