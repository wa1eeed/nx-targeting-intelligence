import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * EntityCard — the ONE card anatomy for the whole platform
 * (owner UX standard, 2026-12-29; see docs/UX-STANDARD.md).
 *
 * Anatomy (fixed order, fixed places):
 *   [leading visual] title (one line)        [status badge] [chevron]
 *                    context (one line, secondary)
 *                    meta row: max 3 items · next step / date
 *
 * Click contract, no exceptions:
 * - With `href`: the WHOLE card is one stretched link. Chevron shows,
 *   hover tints the border, focus ring is visible, Enter opens.
 *   Inner actions (`actions`) sit above the link and never open the card.
 * - Without `href`: no pointer cursor, no hover lift/tint, no chevron —
 *   the card does not pretend to open anything.
 * No paragraphs inside a card. Full text lives on the detail page.
 */
export function EntityCard({
  href,
  ariaLabel,
  leading,
  title,
  titleHref,
  context,
  badge,
  meta,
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
  /** Max 3 short items. */
  meta?: React.ReactNode[];
  nextStep?: React.ReactNode;
  actions?: React.ReactNode;
  accentClassName?: string;
  className?: string;
}) {
  const interactive = Boolean(href);
  return (
    <div
      className={cn(
        "group relative flex min-h-11 items-center gap-3 overflow-hidden rounded-xl border border-border bg-card px-4 py-3 shadow-xs",
        interactive &&
          "transition-colors hover:border-primary/40 hover:bg-accent/40 focus-within:ring-2 focus-within:ring-primary/50",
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
          className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none"
        />
      ) : null}
      {leading ? <span className="pointer-events-none relative shrink-0">{leading}</span> : null}
      <div className="pointer-events-none relative min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          {titleHref ? (
            <Link
              href={titleHref}
              className="pointer-events-auto relative z-10 min-w-0 truncate text-sm font-bold hover:text-primary hover:underline"
            >
              {title}
            </Link>
          ) : (
            <span className="min-w-0 truncate text-sm font-bold">{title}</span>
          )}
          {badge ? <span className="shrink-0">{badge}</span> : null}
        </div>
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
      {actions ? <span className="relative z-10 shrink-0">{actions}</span> : null}
      {interactive ? (
        <ArrowLeft
          aria-hidden
          className="pointer-events-none relative size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:text-primary"
        />
      ) : null}
    </div>
  );
}
