import * as React from "react";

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
    <div className="mb-7 border-b-2 border-foreground/80 pb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-4">
      <div className="flex min-w-0 items-start gap-3.5">
        {icon ? (
          <div className="flex size-12 shrink-0 items-center justify-center rounded-md bg-slate-950 text-white shadow-sm ring-1 ring-slate-950 border-b-4 border-orange-500 mt-0.5">
            {icon}
          </div>
        ) : null}
        <div>
          <h1 className="text-[28px] md:text-4xl font-extrabold tracking-tight leading-none">{title}</h1>
          {description ? (
            <p className="text-sm text-muted-foreground mt-2 max-w-2xl leading-relaxed text-pretty">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{action}</div> : null}
    </div>
  );
}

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
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-card px-6 py-16 text-center">
      {/* Soft spotlight backdrop */}
      <div className="pointer-events-none absolute left-1/2 top-8 size-48 -translate-x-1/2 rounded-full bg-primary/[0.06] blur-3xl" />
      {icon ? (
        <div className="relative mb-4">
          {/* Concentric rings for a composed, intentional feel */}
          <span className="pointer-events-none absolute inset-0 -m-3 rounded-lg ring-1 ring-border" />
          <span className="pointer-events-none absolute inset-0 -m-6 rounded-xl ring-1 ring-border/60" />
          <div className="relative flex size-16 items-center justify-center rounded-md bg-slate-950 text-white shadow-sm ring-1 ring-slate-950 border-b-4 border-orange-500">
            {icon}
          </div>
        </div>
      ) : null}
      <h3 className="relative text-base font-bold">{title}</h3>
      {description ? (
        <p className="relative mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
      ) : null}
      {action ? <div className="relative mt-5">{action}</div> : null}
    </div>
  );
}
