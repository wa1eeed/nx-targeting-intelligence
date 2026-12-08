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
    <div className="flex flex-wrap items-start justify-between gap-4 mb-7">
      <div className="flex items-start gap-3.5">
        {icon ? (
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl grad-bg text-white shadow-card ring-1 ring-white/10 mt-0.5">
            {icon}
          </div>
        ) : null}
        <div>
          <h1 className="text-[26px] md:text-3xl font-extrabold tracking-tight leading-none">{title}</h1>
          {description ? (
            <p className="text-sm text-muted-foreground mt-2 max-w-2xl leading-relaxed text-pretty">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="flex items-center gap-2">{action}</div> : null}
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
    <div className="flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-border/80 bg-muted/20 py-14 px-6">
      {icon ? (
        <div className="mb-3.5 flex size-14 items-center justify-center rounded-2xl bg-card text-muted-foreground/70 shadow-sm ring-1 ring-border/60">
          {icon}
        </div>
      ) : null}
      <h3 className="text-sm font-bold">{title}</h3>
      {description ? (
        <p className="text-sm text-muted-foreground mt-1.5 max-w-md leading-relaxed text-pretty">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
