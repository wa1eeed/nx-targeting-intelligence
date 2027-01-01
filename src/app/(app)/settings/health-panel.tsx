import Link from "next/link";
import { CheckCircle2, CircleAlert, CircleX, Stethoscope } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getReadiness, type HealthState } from "@/lib/services/health";
import { formatDateTime } from "@/lib/utils";

const STATE: Record<HealthState, { label: string; variant: "success" | "warning" | "danger"; icon: any; cls: string }> = {
  ok: { label: "سليم", variant: "success", icon: CheckCircle2, cls: "text-emerald-700 dark:text-emerald-300" },
  missing: { label: "ناقص", variant: "warning", icon: CircleAlert, cls: "text-amber-800 dark:text-amber-300" },
  failed: { label: "فشل", variant: "danger", icon: CircleX, cls: "text-destructive" },
};

/** Wave 5 readiness panel: real checks, each ok/missing/failed + «وش تسوي؟». */
export async function HealthPanel() {
  const { items, checkedAt } = await getReadiness();
  const bad = items.filter((i) => i.state !== "ok").length;
  return (
    <Card className="rounded-[22px] shadow-sm">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <Stethoscope className="size-4 text-primary" />
          وش شغال ووش ناقص
          <span className="text-[13px] font-medium text-muted-foreground">
            فُحص فعلياً {formatDateTime(checkedAt)} — {bad === 0 ? "كل البنود سليمة" : `${bad} بند يحتاج انتباهك`}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border/60">
          {items.map((it) => {
            const s = STATE[it.state];
            const Icon = s.icon;
            return (
              <li key={it.key} className="flex items-start gap-3 py-3">
                <Icon className={`mt-0.5 size-5 shrink-0 ${s.cls}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">{it.label}</span>
                    <Badge variant={s.variant}>{s.label}</Badge>
                    {it.href && it.state !== "ok" ? (
                      <Link href={it.href} className="inline-flex min-h-11 items-center text-[13px] font-semibold text-primary hover:underline">
                        روح صلحه
                      </Link>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{it.detail}</p>
                  <p className="mt-1 text-[13px] leading-relaxed">
                    <span className="font-bold">وش تسوي؟ </span>
                    {it.action}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-border/60 pt-3 text-[13px] leading-relaxed text-muted-foreground">
          الفحوص حقيقية (استعلام قاعدة، استدعاء Resend، فحص حاوية R2، نبضة مجدول، آخر حدث) — ليست مجرد وجود متغيرات بيئة. حدّث الصفحة لإعادة الفحص.
        </p>
      </CardContent>
    </Card>
  );
}
