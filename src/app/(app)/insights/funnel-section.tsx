import Link from "next/link";
import { Filter, Wallet, Scale, Trophy, Percent, XCircle, TrendingDown, ArrowLeft, Hourglass } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { getFunnel, getStageAging, getLossBreakdown } from "@/lib/services/stats";
import { MetricDictionary } from "@/components/metric-dictionary";

const money = (n: number) => `${Math.round(n).toLocaleString("en")} ر.س`;

export async function FunnelSection() {
  const [f, aging, loss] = await Promise.all([getFunnel(), getStageAging(), getLossBreakdown()]);
  const first = Math.max(1, f.stages[0].count);
  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        <StatCard label="قيمة الفرص المفتوحة (تقديرية)" value={money(f.pipelineValue)} icon={<Wallet className="size-4" />} tone="primary" href="/opportunities?stage=open" />
        <StatCard label="القيمة بعد حساب فرصة الفوز" value={money(f.weightedValue)} icon={<Scale className="size-4" />} hint="للترتيب بس، مو توقع فلوس" href="/opportunities?stage=open" />
        <StatCard label="قيمة الصفقات اللي كسبناها" value={money(f.wonValue)} icon={<Trophy className="size-4" />} tone="success" href="/opportunities?status=Won" />
        <StatCard label="نسبة الفوز من كل الفرص" value={`${f.winRate}٪`} icon={<Percent className="size-4" />} hint="من كل الفرص المسجلة" href="/opportunities?status=Won" />
        <StatCard label="نسبة الفوز من اللي انتهت" value={`${f.winRateDecided}٪`} icon={<Percent className="size-4" />} hint="من الصفقات والخساير بس" href="/opportunities?stage=decided" />
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex-row items-center justify-between border-b border-border/60">
          <CardTitle className="flex items-center gap-2"><Filter className="size-4 text-primary" />الفرص حسب المرحلة</CardTitle>
          <Link href="/targeting" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
            من {f.companies} شركة لقيناها <ArrowLeft className="size-3" />
          </Link>
        </CardHeader>
        <CardContent className="pt-5 sm:pt-6">
          <div className="space-y-1 max-w-2xl mx-auto">
            {f.stages.map((s, i) => {
              const prev = i > 0 ? f.stages[i - 1].count : null;
              const conv = prev && prev > 0 ? Math.round((s.count / prev) * 100) : null;
              const width = s.count === 0 ? 22 : Math.max(22, Math.round((s.count / first) * 100)); // min width is layout only; count is exact
              return (
                <div key={s.key}>
                  {conv !== null ? (
                    <div className="flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-muted-foreground">
                      <TrendingDown className="size-3" />تحويل {conv}٪
                    </div>
                  ) : null}
                  <Link
                    href={s.href}
                    className="group relative mx-auto flex h-16 items-center justify-between overflow-hidden rounded-2xl px-6 text-white shadow-card transition-all duration-300 hover:scale-[1.015] press"
                    style={{ width: `${width}%`, minWidth: "200px", background: `linear-gradient(135deg, hsl(214 54% ${34 - i * 3}%), hsl(${200 - i * 3} 48% ${38 - i * 3}%))` }}
                  >
                    <span className="pointer-events-none absolute -right-6 -top-8 size-24 rounded-full bg-white/10 blur-xl" />
                    <span className="relative text-sm font-bold">{s.label}</span>
                    <span className="relative text-2xl font-extrabold tabular-nums">{s.count}</span>
                  </Link>
                </div>
              );
            })}
          </div>

          {f.bottleneck ? (
            <div className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-sm text-amber-700 dark:text-amber-300 text-center leading-relaxed">
              <TrendingDown className="size-4 shrink-0" />
              <span>أقل مرحلة تكمل بعدها الفرص: <b>{f.bottleneck.from} ← {f.bottleneck.to}</b> بنسبة {f.bottleneck.pct}٪ — هنا تضيع أكثر الفرص، ركز عليها.</span>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-border/60 pt-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><XCircle className="size-4 text-destructive" />فرص خسرناها: <span className="font-bold text-foreground tabular-nums">{f.lost}</span></span>
            <span>عمر الفرص المفتوحة: متوسط <span className="font-bold text-foreground tabular-nums">{f.openAvgAgeDays}</span> يوم · الأقدم <span className="font-bold text-foreground tabular-nums">{f.openOldestDays}</span> يوم ({f.openCount} مفتوحة)</span>
          </div>
          <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground text-pretty">
            المراحل تراكمية: كل مرحلة تشمل من بعدها. اضغط أي مرحلة لفتح قائمتها بنفس العدد. القيمة المرجّحة = مجموع (القيمة التقديرية × درجة التأهيل) للفرص المفتوحة.
          </p>
        </CardContent>
      </Card>

      {aging.active.length ? (
        <Card className="mt-6">
          <CardHeader className="flex-row items-center justify-between border-b border-border/60">
            <CardTitle className="flex items-center gap-2"><Hourglass className="size-4 text-primary" />كم تقعد الفرصة في كل مرحلة</CardTitle>
            <span className="text-xs text-muted-foreground">من آخر مرة تحركت</span>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            <div className="space-y-3">
              {aging.active.map((r) => {
                const pct = Math.round((r.avgDays / aging.maxAvg) * 100);
                const isSlow = aging.slowest?.status === r.status && aging.active.length > 1;
                return (
                  <div key={r.status} className="flex items-center gap-3">
                    <span className="w-20 shrink-0 text-xs font-medium text-left">{r.label}</span>
                    <div className="flex-1 h-6 rounded-lg bg-muted overflow-hidden relative">
                      <div
                        className={`h-full rounded-lg ${isSlow ? "bg-amber-500/70" : "bg-primary/60"}`}
                        style={{ width: `${Math.max(6, pct)}%` }}
                      />
                      <span className="absolute inset-y-0 right-2 flex items-center text-xs font-bold tabular-nums text-foreground/80">
                        {r.avgDays} يوم متوسطاً
                      </span>
                    </div>
                    <span className="w-24 shrink-0 text-xs text-muted-foreground tabular-nums text-left">
                      {r.count} فرصة · أقدم {r.maxDays}ي
                    </span>
                  </div>
                );
              })}
            </div>
            {aging.slowest && aging.active.length > 1 ? (
              <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-sm text-amber-700 dark:text-amber-300 text-center leading-relaxed">
                <Hourglass className="size-4 shrink-0" />
                <span>الفرص تمكث أطول في مرحلة <b>{aging.slowest.label}</b> (متوسط {aging.slowest.avgDays} يوم) — حرّكها بمتابعة أو إعادة استهداف.</span>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {loss.total > 0 ? (
        <Card className="mt-6">
          <CardHeader className="flex-row items-center justify-between border-b border-border/60">
            <CardTitle className="flex items-center gap-2"><XCircle className="size-4 text-destructive" />ليش خسرنا</CardTitle>
            <span className="text-xs text-muted-foreground">{loss.total} فرصة خاسرة</span>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            <div className="space-y-3">
              {loss.rows.map((r) => (
                <div key={r.reason} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 text-xs font-medium">{r.reason}</span>
                  <div className="relative h-6 flex-1 overflow-hidden rounded-lg bg-muted">
                    <div className="h-full rounded-lg bg-destructive/55" style={{ width: `${Math.max(6, r.pct)}%` }} />
                    <span className="absolute inset-y-0 right-2 flex items-center text-xs font-bold tabular-nums text-foreground/80">{r.pct}٪</span>
                  </div>
                  <span className="w-12 shrink-0 text-xs text-muted-foreground tabular-nums text-left">{r.count} فرصة</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground text-pretty">
              سجّل سبب الخسارة من زر «تسجيل خسارة» في صفحة الفرصة ليظهر هنا — يساعد على تحسين الاستهداف والرسائل والتسعير.
            </p>
          </CardContent>
        </Card>
      ) : null}
      <div className="mt-6">
        <MetricDictionary keys={["pipeline", "weighted", "qualifiedPlus", "winAll", "winDecided", "replyRate"]} />
      </div>
    </div>
  );
}
