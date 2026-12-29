type Series = { label: string; color: string; values: number[] };

/**
 * Minimal dependency-free multi-line area chart (SVG). Values are daily counts;
 * all series share one Y scale. Renders crisp in light and dark via currentColor-free
 * explicit colors passed by the caller.
 */
export function TrendChart({ series, labels }: { series: Series[]; labels?: string[] }) {
  const n = Math.max(1, ...series.map((s) => s.values.length));
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const W = 100;
  const H = 36;
  const x = (i: number) => (n === 1 ? 0 : (i / (n - 1)) * W);
  const y = (v: number) => H - (v / max) * (H - 4) - 2;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label={series.map((s) => `${s.label}: ${s.values.reduce((a, b) => a + b, 0)}`).join("، ")}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="hsl(var(--border))" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
        ))}
        <line x1={0} x2={W} y1={H - 0.5} y2={H - 0.5} stroke="hsl(var(--border))" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        {series.map((s) => {
          const pts = s.values.map((v, i) => `${x(i)},${y(v)}`);
          const area = `M0,${H} L${pts.join(" L")} L${W},${H} Z`;
          const line = `M${pts.join(" L")}`;
          return (
            <g key={s.label}>
              <path d={area} fill={s.color} opacity={0.08} />
              <path d={line} fill="none" stroke={s.color} strokeWidth={1.2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </g>
          );
        })}
      </svg>
      <div className="flex items-center justify-between mt-1.5">
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2 rounded-full" style={{ background: s.color }} />
              {s.label}
              <span className="tabular-nums text-foreground">{s.values.reduce((a, b) => a + b, 0)}</span>
            </span>
          ))}
        </div>
        {labels && labels.length >= 2 ? (
          <span className="text-xs text-muted-foreground">{labels[0]} – {labels[labels.length - 1]}</span>
        ) : null}
      </div>
    </div>
  );
}
