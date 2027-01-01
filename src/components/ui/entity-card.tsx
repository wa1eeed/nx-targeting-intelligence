import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * EntityCard — the ONE card anatomy for the whole platform
 * (owner UX standard, 2026-12-29; see docs/UX-STANDARD.md).
 *
 * Anatomy (fixed order, fixed places):
 *   [leading visual] title (one line)     [stats columns] [badge] [actions] [›]
 *                    context (one line, secondary)
 *                    meta row: max 3 items (only when no stats carry them)
 *
 * Balance rule (owner verdict 2026-12-29: cards looked empty on one side
 * and crowded on the other): on a wide card the data is NOT a short meta
 * line stuck to the start edge — it is a row of labelled columns with
 * fixed widths (`stats`), aligned identically on every card, so a list
 * reads as one quiet table. The card is its own container: below 64rem
 * of CARD width (mobile, half-width panels) the same stats stack as a
 * divided grid under the title instead of squeezing into narrow columns.
 * The single status badge lives in the end zone, never crowding the title.
 *
 * Click contract, no exceptions:
 * - With `href`: the WHOLE card is one stretched link. Chevron shows,
 *   hover tints the border, focus ring is visible, Enter opens.
 *   Inner actions (`actions`) sit above the link and never open the card.
 * - Without `href`: no pointer cursor, no hover lift/tint, no chevron —
 *   the card does not pretend to open anything.
 * No paragraphs inside a card. Full text lives on the detail page.
 */
export type EntityCardStat = {
  label: string;
  value: React.ReactNode;
  /** Fixed column width on wide cards, so columns align across the list. */
  size?: "sm" | "md" | "lg" | "xl";
  /** Full row when stats stack (long values like the next step). */
  span?: boolean;
};

const STAT_WIDTH: Record<NonNullable<EntityCardStat["size"]>, string> = {
  sm: "[@container_(min-width:64rem)]:w-24",
  md: "[@container_(min-width:64rem)]:w-32",
  lg: "[@container_(min-width:64rem)]:w-44",
  xl: "[@container_(min-width:64rem)]:w-64",
};

export function EntityCard({
  href,
  ariaLabel,
  leading,
  title,
  titleHref,
  context,
  badge,
  meta,
  stats,
  nextStep,
  actions,
  accentClassName,
  className,
}: {
  href?: string;
  ariaLabel?: string;
  leading?: React.ReactNode;
  title: React.ReactNode;
  /** Optional separate link for the title entity (e.g. company page). */
  titleHref?: string;
  context?: React.ReactNode;
  badge?: React.ReactNode;
  /** Max 3 short items. Prefer `stats` on wide lists. */
  meta?: React.ReactNode[];
  /** Labelled data columns: inline on wide cards, stacked grid on narrow. */
  stats?: EntityCardStat[];
  nextStep?: React.ReactNode;
  actions?: React.ReactNode;
  accentClassName?: string;
  className?: string;
}) {
  const interactive = Boolean(href);
  return (
    <div
      className={cn(
        "group relative flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 overflow-hidden rounded-[22px] border border-border bg-card px-4 py-3 shadow-sm [container-type:inline-size]",
        interactive &&
          "transition-colors hover:border-[#046077]/40 hover:bg-accent/40 focus-within:ring-2 focus-within:ring-[#046077]/40",
        className,
      )}
    >
      {accentClassName ? (
        <span aria-hidden className={cn("absolute inset-y-0 start-0 w-1", accentClassName)} />
      ) : null}
      {href ? (
        <Link
          href={href}
          aria-label={ariaLabel}
          className="absolute inset-0 z-0 rounded-[22px] focus-visible:outline-none"
        />
      ) : null}
      {leading ? <span className="pointer-events-none relative order-1 shrink-0">{leading}</span> : null}
      <div className="pointer-events-none relative order-1 min-w-0 flex-1 basis-32">
        {titleHref ? (
          <Link
            href={titleHref}
            className="pointer-events-auto relative z-10 block min-w-0 truncate text-sm font-bold hover:text-primary hover:underline"
          >
            {title}
          </Link>
        ) : (
          <span className="block min-w-0 truncate text-sm font-bold">{title}</span>
        )}
        {context ? (
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{context}</p>
        ) : null}
        {meta?.length || nextStep ? (
          <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted-foreground">
            {(meta ?? []).slice(0, 3).map((m, i) => (
              <span key={i} className="inline-flex items-center gap-1 tabular-nums">
                {i > 0 ? <span aria-hidden className="text-border">·</span> : null}
                {m}
              </span>
            ))}
            {nextStep ? (
              <span className="inline-flex min-w-0 items-center gap-1 font-medium text-foreground/80">
                {meta?.length ? <span aria-hidden className="text-border">·</span> : null}
                <span className="truncate">{nextStep}</span>
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
      {badge ? (
        <span className="pointer-events-none relative order-2 shrink-0 [@container_(min-width:64rem)]:order-3">
          {badge}
        </span>
      ) : null}
      {stats?.length ? (
        <dl className="pointer-events-none relative order-5 grid w-full grid-cols-2 gap-x-4 gap-y-2.5 border-t border-border/60 pt-2.5 sm:grid-cols-3 [@container_(min-width:64rem)]:order-2 [@container_(min-width:64rem)]:flex [@container_(min-width:64rem)]:w-auto [@container_(min-width:64rem)]:shrink-0 [@container_(min-width:64rem)]:items-stretch [@container_(min-width:64rem)]:gap-0 [@container_(min-width:64rem)]:border-t-0 [@container_(min-width:64rem)]:pt-0">
          {stats.map((s) => (
            <div
              key={s.label}
              className={cn(
                "min-w-0",
                s.span && "col-span-2 sm:col-span-1",
                "[@container_(min-width:64rem)]:shrink-0 [@container_(min-width:64rem)]:border-s [@container_(min-width:64rem)]:border-border/60 [@container_(min-width:64rem)]:px-3",
                STAT_WIDTH[s.size ?? "md"],
              )}
            >
              <dt className="text-xs font-medium text-muted-foreground">{s.label}</dt>
              <dd className="mt-0.5 truncate text-sm font-semibold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {actions ? (
        <span className="relative z-10 order-3 ms-auto shrink-0 [@container_(min-width:64rem)]:ms-0 [@container_(min-width:64rem)]:order-4">{actions}</span>
      ) : null}
      {interactive ? (
        <ArrowLeft
          aria-hidden
          className="pointer-events-none relative order-4 size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:text-primary [@container_(min-width:64rem)]:order-5"
        />
      ) : null}
    </div>
  );
}
