import * as React from "react";
import Link from "next/link";
import { EntityCard } from "@/components/ui/entity-card";
import { OpportunityStatusBadge, priorityLabel } from "@/lib/labels";
import { opportunityDisplayName } from "@/lib/opportunity-display";
import { formatMoney } from "@/lib/utils";

/**
 * The ONE opportunity card (owner UX standard, 2026-12-29).
 * The card represents the OPPORTUNITY: short display name as title, its
 * stage as the single badge, its value/priority/score as meta, its next
 * step last. The COMPANY is context only: one secondary line whose name
 * links to the company page. Whole card opens the opportunity; the
 * company link and inner actions sit above the stretched link.
 */
export type OpportunityCardData = {
  id: string;
  need?: string | null;
  product?: string | null;
  dealProduct?: string | null;
  status: string;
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
  } | null;
};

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
  /** Extra meta items after value/priority (card caps at 3 total). */
  meta?: React.ReactNode[];
  nextStep?: React.ReactNode;
  actions?: React.ReactNode;
  /** On the company page itself the company line is redundant. */
  hideCompany?: boolean;
}) {
  const name = opportunityDisplayName(o);
  const companyName = o.company?.nameAr || o.company?.nameEn || null;
  const companyExtra = o.company?.city || o.company?.sector || null;
  const items: React.ReactNode[] = [];
  if (o.estimatedValue) items.push(<span className="money font-semibold text-foreground/80">{formatMoney(o.estimatedValue, o.currency)}</span>);
  if (o.priority === "Urgent" || o.priority === "High") {
    items.push(<span className={o.priority === "Urgent" ? "font-semibold text-destructive" : "font-semibold text-amber-800 dark:text-amber-300"}>أولوية {priorityLabel[o.priority]}</span>);
  }
  items.push(...(meta ?? []));
  if (items.length < 3 && o.qualificationScore != null) items.push(`تأهيل ${o.qualificationScore}٪`);

  return (
    <EntityCard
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
          </>
        ) : (
          "—"
        )
      }
      meta={items}
      nextStep={nextStep}
      actions={actions}
    />
  );
}
