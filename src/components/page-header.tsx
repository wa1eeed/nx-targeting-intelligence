import * as React from "react";

/** Unified page header (design system v3): one title size and rhythm on
 *  every page — 22–24px title, plain description, actions on the same line.
 *  No oversized hero titles, no gradient icon tiles. */
export function PageHeader({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {icon ? (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-accent text-primary [&_svg]:size-5">
            {icon}
          </div>
        ) : null}
        <div className="min-w-0">
          <h1 className="font-extrabold" style={{ fontSize: "var(--text-display)", lineHeight: 1.35 }}>{title}</h1>
          {description ? (
            <p className="mt-0.5 max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{action}</div> : null}
    </div>
  );
}

/** Unified empty state: quiet, one icon, one next step. */
export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center">
      {icon ? (
        <div className="mb-3 flex size-12 items-center justify-center rounded-xl bg-accent text-primary [&_svg]:size-6">
          {icon}
        </div>
      ) : null}
      <h3 className="text-[15px] font-extrabold">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
