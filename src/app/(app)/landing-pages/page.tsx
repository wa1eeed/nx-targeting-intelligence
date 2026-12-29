import Link from "next/link";
import { Globe, Plus, ExternalLink, Eye, Users, AlertTriangle, ImageOff } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { listLandingPages, listLandingLeads } from "@/lib/services/landing-pages";
import { listCampaigns } from "@/lib/services/campaigns";
import { getLandingGuide } from "@/lib/services/landing-guide";
import { createLandingPageAction } from "@/lib/actions/landing-pages";
import { landingPublishGate, claudeLandingRequest, landingThumbnail } from "@/lib/landing-gate";
import { formatDate } from "@/lib/utils";
import { env } from "@/lib/env";
import { LandingRowActions } from "./landing-row-actions";
import { Pagination, parsePage, paginate, clampPage } from "@/components/ui/pagination";
import { LandingGrowth } from "@/components/settings-growth/landing-growth";
import { conversionReport, listSubscribers } from "@/lib/services/subscribers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function LandingPagesPage({ searchParams }: { searchParams: { q?: string; status?: string; leads?: string; page?: string; leadsPage?: string } }) {
  const q = (searchParams.q ?? "").trim();
  const status = ["draft", "published"].includes(searchParams.status ?? "") ? searchParams.status! : "all";
  const [pages, campaigns, guide] = await Promise.all([listLandingPages({ q, status }), listCampaigns(), getLandingGuide()]);
  const base = env.appUrl.replace(/\/$/, "");
  const leadsFor = searchParams.leads ? pages.find((p: any) => p.id === searchParams.leads) : null;
  const leadsPageReq = parsePage(searchParams.leadsPage);
  const leads = leadsFor ? await listLandingLeads(leadsFor.id, 20, (leadsPageReq - 1) * 20) : Object.assign([], { total: 0 });
  const leadsPage = clampPage(leadsPageReq, (leads as any).total ?? leads.length, 20);
  const { pageItems: pageRows, page, total: pagesTotal } = paginate(pages, parsePage(searchParams.page), 12);

  // Forms / subscribers / nurture / visits / conversion (complete growth).
  const plain = (v: any) => JSON.parse(JSON.stringify(v ?? null));
  const [conversion, subs, visitRows] = await Promise.all([
    conversionReport(30).catch(() => null),
    listSubscribers({ take: 100 }).catch(() => ({ items: [], counts: {} })),
    prisma.pageVisit.findMany({ orderBy: { createdAt: "desc" }, take: 50 }).catch(() => []),
  ]);
  const visitCompanyIds = [...new Set((visitRows as any[]).map((v) => v.companyId).filter(Boolean))];
  const visitContactIds = [...new Set((visitRows as any[]).map((v) => v.contactId).filter(Boolean))];
  const visitSubIds = [...new Set((visitRows as any[]).map((v) => v.subscriberId).filter(Boolean))];
  const subCompanyIds = [...new Set((subs.items as any[]).map((s) => s.companyId).filter(Boolean))];
  const [visitCompanies, visitContacts, visitSubs] = await Promise.all([
    prisma.company.findMany({ where: { id: { in: [...visitCompanyIds, ...subCompanyIds] } }, select: { id: true, nameAr: true, nameEn: true } }).catch(() => []),
    prisma.contact.findMany({ where: { id: { in: visitContactIds } }, select: { id: true, name: true } }).catch(() => []),
    prisma.subscriber.findMany({ where: { id: { in: visitSubIds } }, select: { id: true, email: true } }).catch(() => []),
  ]);
  const companyNameOf = (id: string | null) => {
    const c = (visitCompanies as any[]).find((x) => x.id === id);
    return c ? c.nameAr || c.nameEn : null;
  };

  return (
    <div>
      <PageHeader
        icon={<Globe className="size-6" />}
        title="صفحات العرض"
        description={`صفحات يصمّمها Claude وفق «دليل تصميم صفحات العرض» (الإصدار ${guide.version}). بوابة نشر تمنع نشر القالب التجريبي، وكل صفحة منشورة تلتقط عملاء بنموذج أسفلها.`}
      />

      <Card className="mb-5">
        <CardContent className="pt-5 sm:pt-6">
          <form action={createLandingPageAction} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-0 sm:min-w-[12rem]">
              <Field label="عنوان الصفحة" htmlFor="lp-new-title"><Input id="lp-new-title" name="title" required placeholder="مثال: نظام تتبّع الأسطول" /></Field>
            </div>
            <Field label="الرابط (اختياري)" htmlFor="lp-new-slug"><Input id="lp-new-slug" name="slug" dir="ltr" placeholder="fleet-tracking" className="w-40" /></Field>
            <Field label="الحملة (اختياري)" htmlFor="lp-new-campaign">
              <Select id="lp-new-campaign" name="campaignId" className="w-44">
                <option value="">—</option>
                {campaigns.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Button type="submit"><Plus className="size-4" />إنشاء مسودة</Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">
            تُنشأ كمسودة قالب — انسخ «طلب Claude» من بطاقتها (فيه معرفها) ليصمّم محتواها عبر MCP، ثم راجِع وانشر. القالب لا يُنشر كما هو.
          </p>
        </CardContent>
      </Card>

      <form method="get" className="mb-4 flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-0 sm:min-w-[14rem] flex-1">
          <Field label="بحث بالعنوان أو الرابط" htmlFor="lp-q"><Input id="lp-q" name="q" defaultValue={q} placeholder="ابحث…" /></Field>
        </div>
        <Field label="الحالة" htmlFor="lp-status">
          <Select id="lp-status" name="status" defaultValue={status} className="w-40">
            <option value="all">الكل</option>
            <option value="draft">مسودات</option>
            <option value="published">منشورة</option>
          </Select>
        </Field>
        <Button type="submit" variant="outline">تصفية</Button>
        {q || status !== "all" ? <Button asChild variant="ghost"><Link href="/landing-pages">مسح الكل</Link></Button> : null}
      </form>

      {leadsFor ? (
        <Card className="mb-5 border-primary/25">
          <CardContent className="pt-5 sm:pt-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-bold">عملاء «{leadsFor.title}» الملتقطون ({(leadsFor as any)._count.leads})</h3>
              <Link href="/landing-pages" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">إغلاق</Link>
            </div>
            {leads.length ? (
              <ul className="divide-y divide-border/60">
                {leads.map((l: any) => (
                  <li key={l.id} className="py-2.5 text-sm">
                    <b>{l.name}</b>
                    {l.email ? <span dir="ltr" className="ms-2 text-muted-foreground">{l.email}</span> : null}
                    {l.phone ? <span dir="ltr" className="ms-2 text-muted-foreground">{l.phone}</span> : null}
                    <span className="ms-2 text-xs text-muted-foreground">{formatDate(l.createdAt)}</span>
                    {l.message ? <p className="mt-1 text-muted-foreground">{l.message}</p> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">لا عملاء ملتقطين بعد من هذه الصفحة.</p>}
            <Pagination total={(leads as any).total ?? leads.length} page={leadsPage} pageSize={20} basePath="/landing-pages" params={{ q: q || undefined, status: status !== "all" ? status : undefined, leads: leadsFor.id, page: page > 1 ? String(page) : undefined }} paramName="leadsPage" />
          </CardContent>
        </Card>
      ) : null}

      {pages.length ? (
        <div className="grid gap-3">
          {pageRows.map((p: any) => {
            const published = p.status === "published";
            const gate = landingPublishGate(p);
            const thumb = p.ogImage || landingThumbnail(p.html);
            const conv = p.views > 0 ? Math.round((p._count.leads / p.views) * 1000) / 10 : 0;
            return (
              <Card key={p.id}>
                <CardContent className="flex flex-wrap items-center gap-4 pt-5 sm:pt-6">
                  <div className="hidden h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted sm:block">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" className="size-full object-cover" />
                    ) : (
                      <span className="grid size-full place-items-center text-muted-foreground"><ImageOff className="size-5" /></span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold">{p.title}</h3>
                      <Badge variant={published ? "success" : "muted"}>{published ? "منشورة" : "مسودة"}</Badge>
                      {!published && !gate.ok ? <Badge variant="warning"><AlertTriangle className="size-3" />ما تصلح للنشر للحين</Badge> : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <Link href={`/landing/${p.slug}`} target="_blank" className="inline-flex min-h-11 items-center gap-1 font-mono text-primary hover:underline" dir="ltr">
                        /landing/{p.slug}<ExternalLink className="size-3" />
                      </Link>
                      <span className="inline-flex items-center gap-1"><Eye className="size-3.5" />{p.views.toLocaleString("ar-SA")} مشاهدة</span>
                      <Link href={`/landing-pages?leads=${p.id}`} className="inline-flex min-h-11 items-center gap-1 text-primary hover:underline">
                        <Users className="size-3.5" />{p._count.leads} عميل ملتقط{published ? ` · تحويل ${conv}٪` : ""}
                      </Link>
                      <span>أُنشئت {formatDate(p.createdAt)}</span>
                      {p.publishedAt ? <span>نُشرت {formatDate(p.publishedAt)}</span> : null}
                      <span>آخر تحديث {formatDate(p.updatedAt)}</span>
                      {p.campaign ? <span>الحملة: {p.campaign.name}</span> : null}
                      {p.seoTitle ? <span>SEO: {p.seoTitle}</span> : <span>ما فيه عنوان بحث</span>}
                    </div>
                    {!published && !gate.ok ? (
                      <ul className="mt-1.5 list-disc space-y-0.5 ps-5 text-xs text-amber-700 dark:text-amber-300">
                        {gate.blockers.map((b, i) => <li key={i}>{b}</li>)}
                      </ul>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link href={`/landing/${p.slug}`} target="_blank" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                      <Eye className="size-4" />معاينة
                    </Link>
                    <LandingRowActions
                      id={p.id} status={p.status} title={p.title} slug={p.slug}
                      publicUrl={`${base}/landing/${p.slug}`}
                      claudeRequest={claudeLandingRequest(p)}
                      seoTitle={p.seoTitle} seoDescription={p.seoDescription} ogImage={p.ogImage}
                      blockers={gate.blockers}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Globe className="size-6" />}
          title={q || status !== "all" ? "ما لقينا شي" : "لا توجد صفحات هبوط بعد"}
          description={q || status !== "all" ? "جرب بحث ثاني أو امسح الفلتر." : "أنشئ مسودة ثم اانسخ طلب التصميم من بطاقتها ليصمّمها عبر MCP."}
        />
      )}
      <Pagination total={pagesTotal} page={page} pageSize={12} basePath="/landing-pages" params={{ q: q || undefined, status: status !== "all" ? status : undefined, leads: searchParams.leads, leadsPage: leadsPage > 1 ? String(leadsPage) : undefined }} />

      {/* Forms, subscribers, nurture, visits, conversion */}
      <div className="mt-10">
        <h2 className="text-lg font-extrabold">النماذج والمشتركون والتغذية والتحويل</h2>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
          اشتراك بموافقة صريحة وتأكيد مزدوج، تغذية بمهام لك للمؤكدين فقط، وزيارات مرتبطة بشركة أو جهة، وتقرير تحويل من الزيارة للحجز.
        </p>
        <div className="mt-4">
          {conversion ? (
            <LandingGrowth
              conversion={plain(conversion)}
              subscribers={plain((subs.items as any[]).map((s) => ({ ...s, companyName: companyNameOf(s.companyId) })))}
              counts={subs.counts}
              visits={plain((visitRows as any[]).map((v) => ({
                ...v,
                companyName: companyNameOf(v.companyId),
                contactName: (visitContacts as any[]).find((c) => c.id === v.contactId)?.name ?? null,
                subscriberEmail: (visitSubs as any[]).find((s) => s.id === v.subscriberId)?.email ?? null,
              })))}
              appUrl={base}
            />
          ) : (
            <Card><CardContent className="pt-5 text-sm text-muted-foreground">تعذّر جلب بيانات المشتركين والتحويل — حدّث الصفحة وحاول مرة ثانية.</CardContent></Card>
          )}
        </div>
      </div>
    </div>
  );
}
