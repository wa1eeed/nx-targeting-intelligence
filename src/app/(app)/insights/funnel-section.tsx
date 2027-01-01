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
      <div className="grid grid-cols-1 gap-3 mb-3 sm:grid-cols-3">
        <StatCard className="rounded-[22px] shadow-sm" label={f.pipelineLabel} value={money(f.pipelineValue)} icon={<Wallet className="size-4" />} tone="primary" hint={`${f.pipelineValuedCount} مدخلة القيمة من ${f.openCount} مفتوحة (${f.pipelineCoveragePercent}%)`} href="/opportunities?stage=open" />
        <StatCard className="rounded-[22px] shadow-sm" label="قيمة الصفقات اللي كسبناها" value={money(f.wonValue)} icon={<Trophy className="size-4" />} tone="success" href="/opportunities?status=Won" />
        <StatCard className="rounded-[22px] shadow-sm" label="نسبة الفوز من اللي انتهت" value={`${f.winRateDecided}%`} icon={<Percent className="size-4" />} hint="من الصفقات والخساير بس" href="/opportunities?stage=decided" />
      </div>
      <details className="mb-6 rounded-[22px] border border-border bg-card px-4 py-1 shadow-sm">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold [&::-webkit-details-marker]:hidden">أرقام متقدمة للترتيب<span aria-hidden className="text-muted-foreground">▾</span></summary>
        <div className="grid gap-3 pb-4 sm:grid-cols-2">
          {f.showWeighted ? (
            <StatCard className="rounded-[22px] shadow-sm" label="قيمة مرجحة بدرجة التأهيل" value={money(f.weightedValue)} icon={<Scale className="size-4" />} hint="للترتيب بس — درجة التأهيل مو احتمال فوز، ومو توقع فلوس" href="/opportunities?stage=open" />
          ) : (
            <div className="flex min-h-11 items-center rounded-[16px] border border-dashed border-border px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
              القيمة المرجحة مخفية: تغطية القيم {f.pipelineCoveragePercent}% بس (أقل من 50%)، وعرضها يوهم إنها توقع.
            </div>
          )}
          <StatCard className="rounded-[22px] shadow-sm" label="نسبة الفوز من كل الفرص" value={`${f.winRate}%`} icon={<Percent className="size-4" />} hint="من كل الفرص المسجلة، حتى المفتوحة" href="/opportunities?status=Won" />
        </div>
      </details>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2"><Filter className="size-4 text-primary" />الفرص حسب المرحلة</CardTitle>
          <Link href="/targeting" className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-primary transition-colors">
            من {f.companies} عميل محتمل لقيناها <ArrowLeft className="size-3" />
          </Link>
        </CardHeader>
        <CardContent className="pt-5 sm:pt-6">
          <div className="mx-auto max-w-3xl space-y-1">
            {f.stages.map((s, i) => {
              const prev = i > 0 ? f.stages[i - 1].count : null;
              const conv = prev && prev > 0 ? Math.round((s.count / prev) * 100) : null;
              const width = s.count === 0 ? 0 : Math.max(2, Math.round((s.count / first) * 100));
              return (
                <div key={s.key}>
                  {conv !== null ? (
                    <div className="flex items-center gap-1.5 py-1 ps-36 text-[13px] font-medium text-muted-foreground">
                      <TrendingDown className="size-3" />كمل من اللي قبلها {conv}%
                    </div>
                  ) : null}
                  <Link href={s.href} className="group flex min-h-11 items-center gap-3 rounded-[16px] px-2 py-1.5 transition-colors hover:bg-accent/50">
                    <span className="w-32 shrink-0 text-sm font-bold">{s.label}</span>
                    <span className="h-5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-gradient-to-l from-[#0aa6a6] to-[#046077]" style={{ width: `${width}%`, opacity: 1 - i * 0.11 }} />
                    </span>
                    <span className="num w-10 shrink-0 text-left text-lg font-extrabold">{s.count}</span>
                  </Link>
                </div>
              );
            })}
          </div>

          {f.bottleneck ? (
            <div className="mt-6 flex items-center gap-2 rounded-[16px] bg-gradient-to-l from-amber-500/[0.10] to-transparent px-4 py-3 text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
              <TrendingDown className="size-4 shrink-0" />
              <span>أقل مرحلة تكمل بعدها الفرص: <b>{f.bottleneck.from} ← {f.bottleneck.to}</b> بنسبة {f.bottleneck.pct}% — هنا تضيع أكثر الفرص، ركز عليها.</span>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-border/60 pt-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><XCircle className="size-4 text-destructive" />فرص خسرناها: <span className="font-bold text-foreground tabular-nums">{f.lost}</span></span>
            <span>عمر الفرص المفتوحة: متوسط <span className="font-bold text-foreground tabular-nums">{f.openAvgAgeDays}</span> يوم · الأقدم <span className="font-bold text-foreground tabular-nums">{f.openOldestDays}</span> يوم ({f.openCount} مفتوحة)</span>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground text-pretty">
            المراحل تراكمية: كل مرحلة تشمل من بعدها، و«تم التواصل» تتقدم آلياً أول ما تطلع رسالة فعلياً. اضغط أي مرحلة لفتح قائمتها بنفس العدد. {f.pipelineNote}
          </p>
        </CardContent>
      </Card>

      {aging.active.length ? (
        <details className="group mt-6"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.05] to-transparent px-4 text-sm font-bold shadow-sm [&::-webkit-details-marker]:hidden">كم تقعد الفرصة في كل مرحلة؟<span aria-hidden className="text-muted-foreground">▾</span></summary>
        <Card className="mt-3 rounded-[22px] shadow-sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2"><Hourglass className="size-4 text-primary" />كم تقعد الفرصة في كل مرحلة</CardTitle>
            <span className="text-[13px] text-muted-foreground">من آخر مرة تحركت</span>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            <div className="space-y-3">
              {aging.active.map((r) => {
                const pct = Math.round((r.avgDays / aging.maxAvg) * 100);
                const isSlow = aging.slowest?.status === r.status && aging.active.length > 1;
                return (
                  <div key={r.status} className="flex items-center gap-3">
                    <span className="w-20 shrink-0 text-[13px] font-medium text-left">{r.label}</span>
                    <div className="relative h-6 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${isSlow ? "bg-gradient-to-l from-amber-400 to-amber-600" : "bg-gradient-to-l from-[#0aa6a6] to-[#046077]"}`}
                        style={{ width: `${Math.max(6, pct)}%` }}
                      />
                      <span className="absolute inset-y-0 right-2 flex items-center text-[13px] font-bold tabular-nums text-foreground/80">
                        {r.avgDays} يوم متوسطاً
                      </span>
                    </div>
                    <span className="w-24 shrink-0 text-[13px] text-muted-foreground tabular-nums text-left">
                      {r.count} فرصة · أقدم {r.maxDays}ي
                    </span>
                  </div>
                );
              })}
            </div>
            {aging.slowest && aging.active.length > 1 ? (
              <div className="mt-5 flex items-center gap-2 rounded-[16px] bg-gradient-to-l from-amber-500/[0.10] to-transparent px-4 py-3 text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
                <Hourglass className="size-4 shrink-0" />
                <span>الفرص تمكث أطول في مرحلة <b>{aging.slowest.label}</b> (متوسط {aging.slowest.avgDays} يوم) — حرّكها بمتابعة أو إعادة استهداف.</span>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </details>
      ) : null}

      {loss.total > 0 ? (
        <details className="group mt-6"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.05] to-transparent px-4 text-sm font-bold shadow-sm [&::-webkit-details-marker]:hidden">ليش خسرنا؟ ({loss.total} فرصة)<span aria-hidden className="text-muted-foreground">▾</span></summary>
        <Card className="mt-3 rounded-[22px] shadow-sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2"><XCircle className="size-4 text-destructive" />ليش خسرنا</CardTitle>
            <span className="text-[13px] text-muted-foreground">{loss.total} فرصة خاسرة</span>
          </CardHeader>
          <CardContent className="pt-5 sm:pt-6">
            <div className="space-y-3">
              {loss.rows.map((r) => (
                <div key={r.reason} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 text-[13px] font-medium">{r.reason}</span>
                  <div className="relative h-6 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-gradient-to-l from-destructive/70 to-destructive/40" style={{ width: `${Math.max(6, r.pct)}%` }} />
                    <span className="absolute inset-y-0 right-2 flex items-center text-[13px] font-bold tabular-nums text-foreground/80">{r.pct}%</span>
                  </div>
                  <span className="w-12 shrink-0 text-[13px] text-muted-foreground tabular-nums text-left">{r.count} فرصة</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground text-pretty">
              سجّل سبب الخسارة من زر «تسجيل خسارة» في صفحة الفرصة ليظهر هنا — يساعد على تحسين الاستهداف والرسائل والتسعير.
            </p>
          </CardContent>
        </Card>
      </details>
      ) : null}
      <div className="mt-6">
        <MetricDictionary keys={["pipeline", "weighted", "qualifiedPlus", "winAll", "winDecided", "replyRate"]} />
      </div>
    </div>
  );
}
