import Link from "next/link";
import { Filter, Wallet, Scale, Trophy, Percent, XCircle, TrendingDown, ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { PageHeader } from "@/components/page-header";
import { getFunnel } from "@/lib/services/stats";

export const dynamic = "force-dynamic";

const money = (n: number) => `${Math.round(n).toLocaleString("en")} ر.س`;

const stageHref: Record<string, string> = {
  discovered: "/targeting",
  opportunities: "/opportunities",
  qualified: "/opportunities?status=Qualified",
  contacted: "/opportunities?status=Contacted",
  replied: "/opportunities?status=Replied",
  won: "/opportunities?status=Won",
};

export default async function FunnelPage() {
  const f = await getFunnel();
  const first = Math.max(1, f.stages[0].count);

  return (
    <div className="animate-in">
      <PageHeader
        icon={<Filter className="size-5" />}
        title="قمع المبيعات"
        description="رحلة التحويل من الاكتشاف إلى الصفقة المكسوبة، مع قيمة الـ pipeline ومعدلات التحويل — كلها من البيانات الفعلية."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard label="قيمة الـ pipeline (مفتوحة)" value={money(f.pipelineValue)} icon={<Wallet className="size-4" />} tone="primary" />
        <StatCard label="القيمة المرجّحة (تأهيل×قيمة)" value={money(f.weightedValue)} icon={<Scale className="size-4" />} hint="توقّع واقعي" />
        <StatCard label="قيمة الصفقات المكسوبة" value={money(f.wonValue)} icon={<Trophy className="size-4" />} tone="success" />
        <StatCard label="معدل الفوز" value={`${f.winRate}٪`} icon={<Percent className="size-4" />} />
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex-row items-center justify-between border-b border-border/60">
          <CardTitle className="flex items-center gap-2"><Filter className="size-4 text-primary" />القمع</CardTitle>
          <Link href="/targeting" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
            من {f.companies} شركة مكتشفة <ArrowLeft className="size-3" />
          </Link>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-1 max-w-2xl mx-auto">
            {f.stages.map((s, i) => {
              const prev = i > 0 ? f.stages[i - 1].count : null;
              const conv = prev && prev > 0 ? Math.round((s.count / prev) * 100) : null;
              const width = Math.max(22, Math.round((s.count / first) * 100));
              return (
                <div key={s.key}>
                  {conv !== null ? (
                    <div className="flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium text-muted-foreground">
                      <TrendingDown className="size-3" />تحويل {conv}٪
                    </div>
                  ) : null}
                  <Link
                    href={stageHref[s.key] ?? "#"}
                    className="group relative mx-auto flex h-16 items-center justify-between overflow-hidden rounded-2xl px-6 text-white shadow-card transition-all duration-300 hover:scale-[1.015] press"
                    style={{
                      width: `${width}%`,
                      minWidth: "200px",
                      background: `linear-gradient(135deg, hsl(233 64% ${58 - i * 3}%), hsl(${252 + i * 4} 62% ${60 - i * 3}%))`,
                    }}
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
              <span>أضعف تحويل: <b>{f.bottleneck.from} ← {f.bottleneck.to}</b> بنسبة {f.bottleneck.pct}٪ — هذا اختناق القمع، ركّز جهدك هنا.</span>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-border/60 pt-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><XCircle className="size-4 text-destructive" />الفرص الخاسرة: <span className="font-bold text-foreground tabular-nums">{f.lost}</span></span>
            <span>عمر الفرص المفتوحة: متوسط <span className="font-bold text-foreground tabular-nums">{f.openAvgAgeDays}</span> يوم · الأقدم <span className="font-bold text-foreground tabular-nums">{f.openOldestDays}</span> يوم ({f.openCount} مفتوحة)</span>
          </div>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground text-pretty">
            المراحل تراكمية: كل مرحلة تشمل من بعدها. اضغط أي مرحلة لفتح قائمتها. القيمة المرجّحة = مجموع (القيمة التقديرية × درجة التأهيل) للفرص المفتوحة.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
