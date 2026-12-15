import Link from "next/link";
import { Globe, Plus, ExternalLink, Eye } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { listLandingPages } from "@/lib/services/landing-pages";
import { listCampaigns } from "@/lib/services/campaigns";
import { getLandingGuide } from "@/lib/services/landing-guide";
import { createLandingPageAction } from "@/lib/actions/landing-pages";
import { LandingRowActions } from "./landing-row-actions";

export const dynamic = "force-dynamic";

export default async function LandingPagesPage() {
  const [pages, campaigns, guide] = await Promise.all([listLandingPages(), listCampaigns(), getLandingGuide()]);

  return (
    <div>
      <PageHeader
        icon={<Globe className="size-6" />}
        title="صفحات الهبوط"
        description={`صفحات هبوط احترافية يصمّمها Claude وفق «دليل تصميم صفحات الهبوط» (الإصدار ${guide.version})، تراجعها وتنشرها على /landing.`}
      />

      {/* Create a draft */}
      <Card className="mb-5">
        <CardContent className="pt-5">
          <form action={createLandingPageAction} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[12rem]">
              <Field label="عنوان الصفحة"><Input name="title" required placeholder="مثال: نظام تتبّع الأسطول" /></Field>
            </div>
            <Field label="الرابط (اختياري)"><Input name="slug" dir="ltr" placeholder="fleet-tracking" className="w-40" /></Field>
            <Field label="الحملة (اختياري)">
              <Select name="campaignId" className="w-44">
                <option value="">—</option>
                {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Button type="submit"><Plus className="size-4" />إنشاء مسودة</Button>
          </form>
          <p className="mt-2 text-[11px] text-muted-foreground">
            تُنشأ كمسودة فارغة؛ اطلب من Claude تصميم محتواها عبر MCP (يقرأ دليل الهبوط أولاً)، ثم راجِعها وانشرها.
          </p>
        </CardContent>
      </Card>

      {/* List */}
      {pages.length ? (
        <div className="grid gap-3">
          {pages.map((p) => {
            const published = p.status === "published";
            return (
              <Card key={p.id} interactive>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold truncate">{p.title}</h3>
                      <Badge variant={published ? "success" : "muted"}>{published ? "منشورة" : "مسودة"}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
                      <Link href={`/landing/${p.slug}`} target="_blank" className="inline-flex items-center gap-1 font-mono text-primary hover:underline" dir="ltr">
                        /landing/{p.slug}<ExternalLink className="size-3" />
                      </Link>
                      <span className="inline-flex items-center gap-1"><Eye className="size-3.5" />{p.views.toLocaleString("ar-SA")}</span>
                      {p.campaign ? <span>الحملة: {p.campaign.name}</span> : null}
                      {p.guideVersion != null ? <span>دليل v{p.guideVersion}</span> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Link href={`/landing/${p.slug}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-lg border px-3 h-9 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                      <Eye className="size-4" />معاينة
                    </Link>
                    <LandingRowActions id={p.id} status={p.status} title={p.title} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Globe className="size-6" />}
          title="لا توجد صفحات هبوط بعد"
          description="أنشئ مسودة ثم اطلب من Claude تصميمها، أو اطلب منه إنشاء صفحة هبوط لحملة مباشرةً عبر MCP."
        />
      )}
    </div>
  );
}
