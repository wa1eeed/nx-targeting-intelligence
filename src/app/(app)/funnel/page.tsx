import Link from "next/link";
import { Filter, Wallet, Scale, Trophy, Percent, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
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
    <div>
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

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2"><Filter className="size-4 text-primary" />القمع</CardTitle>
          <Link href="/targeting" className="text-xs text-muted-foreground hover:text-primary">من {f.companies} شركة مكتشفة →</Link>
        </CardHeader>
        <CardContent>
          <div className="space-y-2.5 max-w-2xl mx-auto py-2">
            {f.stages.map((s, i) => {
              const prev = i > 0 ? f.stages[i - 1].count : null;
              const conv = prev && prev > 0 ? Math.round((s.count / prev) * 100) : null;
              const width = Math.max(14, Math.round((s.count / first) * 100));
              const opacity = 1 - i * 0.13;
              return (
                <div key={s.key}>
                  {conv !== null ? (
                    <div className="text-center text-[11px] text-muted-foreground py-1">تحويل {conv}٪ ↓</div>
                  ) : null}
                  <Link
                    href={stageHref[s.key] ?? "#"}
                    className="group block mx-auto rounded-xl text-primary-foreground transition-transform hover:scale-[1.01]"
                    style={{
                      width: `${width}%`,
                      minWidth: "180px",
                      background: `linear-gradient(90deg, hsl(var(--primary)/${opacity}), hsl(var(--primary)/${opacity * 0.75}))`,
                    }}
                  >
                    <div className="flex items-center justify-between px-5 py-3.5">
                      <span className="text-sm font-semibold">{s.label}</span>
                      <span className="text-lg font-bold tabular-nums">{s.count}</span>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>

          {f.bottleneck ? (
            <div className="mt-5 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-sm text-amber-700 dark:text-amber-300 text-center leading-relaxed">
              أضعف تحويل: <b>{f.bottleneck.from} ← {f.bottleneck.to}</b> بنسبة {f.bottleneck.pct}٪ — هذا اختناق القمع، ركّز جهدك هنا.
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-5 pt-4 border-t border-border text-sm text-muted-foreground">
            <span className="flex items-center gap-2"><XCircle className="size-4 text-destructive" />الفرص الخاسرة: <span className="text-foreground tabular-nums">{f.lost}</span></span>
            <span>عمر الفرص المفتوحة: متوسط <span className="text-foreground tabular-nums">{f.openAvgAgeDays}</span> يوم · الأقدم <span className="text-foreground tabular-nums">{f.openOldestDays}</span> يوم ({f.openCount} مفتوحة)</span>
          </div>
          <p className="text-[11px] text-muted-foreground text-center mt-3 leading-relaxed">
            المراحل تراكمية: كل مرحلة تشمل من بعدها. اضغط أي مرحلة لفتح قائمتها. القيمة المرجّحة = مجموع (القيمة التقديرية × درجة التأهيل) للفرص المفتوحة.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
