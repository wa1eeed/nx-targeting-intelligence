import Link from "next/link";
import { Globe, Plus, ExternalLink, Eye, Users, ImageOff } from "lucide-react";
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
import { AutoFilterForm } from "@/components/auto-filter-form";
import { env } from "@/lib/env";
import { LandingRowActions } from "./landing-row-actions";
import { trackedLandingUrl } from "@/lib/landing-sections";
import { EntityCard } from "@/components/ui/entity-card";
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
        description="راجع الصفحات، انشر الجاهز، وشوف العملاء اللي التقطتهم."
      />

      <details className="mb-5 rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.05] to-transparent shadow-sm">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50 [&::-webkit-details-marker]:hidden"><span className="inline-flex min-h-11 items-center gap-1.5 rounded-[16px] bg-gradient-to-l from-[#046077] to-[#0b3556] px-3.5 text-sm font-bold text-white shadow-sm"><Plus className="size-4" aria-hidden />صفحة عرض جديدة</span><span aria-hidden className="ms-auto text-muted-foreground">▾</span></summary>
        <div className="border-t border-border px-4 py-4 sm:px-5">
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
          <p className="mt-2 text-[13px] text-muted-foreground">
            تنشأ مسودة قالب. انسخ «طلب التصميم» من بطاقتها، راجع النتيجة، بعدين انشر. القالب ما يننشر مثل ما هو.
          </p>
        </div>
      </details>

      <AutoFilterForm className="mb-4 flex flex-wrap items-center gap-2" role="search">
        <div className="min-w-0 sm:min-w-[14rem] flex-1">
          <Input id="lp-q" name="q" defaultValue={q} placeholder="ابحث بالعنوان أو الرابط…" aria-label="بحث بالعنوان أو الرابط" />
        </div>
          <Select id="lp-status" name="status" defaultValue={status} className="w-40" aria-label="الحالة">
            <option value="all">الكل</option>
            <option value="draft">مسودات</option>
            <option value="published">منشورة</option>
          </Select>
        {q || status !== "all" ? <Button asChild variant="ghost"><Link href="/landing-pages">مسح الكل</Link></Button> : null}
      </AutoFilterForm>

      {leadsFor ? (
        <Card className="mb-5 rounded-[22px] border-primary/25 shadow-sm">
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
                    <span className="ms-2 text-[13px] text-muted-foreground">{formatDate(l.createdAt)}</span>
                    {l.message ? <p className="mt-1 text-muted-foreground">{l.message}</p> : null}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">ما التقطت عملاء بعد من هذه الصفحة.</p>}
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
              <div key={p.id} className="space-y-2">
                <EntityCard
                  className="rounded-[22px] shadow-sm transition-colors hover:border-primary/30"
                  href={`/landing-pages?leads=${p.id}`}
                  ariaLabel={`فتح عملاء صفحة ${p.title}`}
                  leading={
                    <span className="hidden h-12 w-[4.5rem] overflow-hidden rounded-[14px] border border-border bg-gradient-to-b from-[#046077]/[0.08] to-transparent sm:block">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb} alt="" className="size-full object-cover" />
                      ) : (
                        <span className="grid size-full place-items-center text-muted-foreground"><ImageOff className="size-5" /></span>
                      )}
                    </span>
                  }
                  title={p.title}
                  badge={<Badge variant={published ? "success" : "muted"}>{published ? "منشورة" : "مسودة"}</Badge>}
                  context={<span dir="ltr" className="font-mono">/landing/{p.slug}</span>}
                  meta={[
                    <span key="v" className="inline-flex items-center gap-1"><Eye className="size-3.5" />{p.views.toLocaleString("en")} زيارة · {(p.clicks ?? 0).toLocaleString("en")} نقرة زر · {p._count.leads} إرسال نموذج</span>,
                    <span key="l" className="inline-flex items-center gap-1"><Users className="size-3.5" />{p._count.leads} عميل ملتقط{published && p.views > 0 ? ` · تحويل ${conv}%` : ""}</span>,
                    p.campaign ? <span key="c">الحملة: {p.campaign.name}</span> : <span key="u">آخر تحديث {formatDate(p.updatedAt)}</span>,
                  ]}
                  nextStep={!published && !gate.ok ? "ما تصلح للنشر للحين — شوف السبب تحت" : undefined}
                />
                <div className="flex flex-wrap items-center gap-1.5 ps-1">
                  <Link href={`/landing/${p.slug}`} target="_blank" className="inline-flex min-h-11 items-center gap-1.5 rounded-[16px] border border-input bg-card px-3 text-sm font-semibold shadow-xs transition-colors hover:border-primary/40 hover:bg-accent/60">
                    <Eye className="size-4" />افتح في نافذة جديدة<ExternalLink className="size-3.5" />
                  </Link>
                  <LandingRowActions
                    id={p.id} status={p.status} title={p.title} slug={p.slug}
                    publicUrl={trackedLandingUrl(base, p.slug, p.campaignId)} sections={p.sections}
                    claudeRequest={claudeLandingRequest(p)}
                    seoTitle={p.seoTitle} seoDescription={p.seoDescription} ogImage={p.ogImage}
                    blockers={gate.blockers}
                  />
                </div>
                {!published && !gate.ok ? (
                  <ul className="list-disc space-y-0.5 rounded-[16px] bg-gradient-to-l from-amber-500/[0.10] to-transparent px-4 py-3 ps-8 text-[13px] font-semibold text-amber-700 dark:text-amber-300">
                    {gate.blockers.map((b: string, i: number) => <li key={i}>{b}</li>)}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Globe className="size-6" />}
          title={q || status !== "all" ? "ما لقينا شي" : "ما فيه صفحات عرض بعد"}
          description={q || status !== "all" ? "جرّب بحث ثاني أو امسح التصفية." : "سو صفحة جديدة من فوق، وانسخ طلب التصميم من بطاقتها."}
        />
      )}
      <Pagination total={pagesTotal} page={page} pageSize={12} basePath="/landing-pages" params={{ q: q || undefined, status: status !== "all" ? status : undefined, leads: searchParams.leads, leadsPage: leadsPage > 1 ? String(leadsPage) : undefined }} />

      {/* Forms, subscribers, nurture, visits, conversion */}
      <details className="mt-10">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.05] to-transparent px-4 text-base font-extrabold shadow-sm [&::-webkit-details-marker]:hidden">
          المشتركون والزيارات والتحويل
          <span aria-hidden className="text-muted-foreground">▾</span>
        </summary>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          اشتراك بموافقة صريحة وتأكيد مزدوج، وزيارات مرتبطة بعميل محتمل أو جهة، وتحويل من الزيارة للحجز.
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
            <Card className="rounded-[22px] shadow-sm"><CardContent className="pt-5 text-sm text-muted-foreground">تعذّر جلب بيانات المشتركين والتحويل — حدّث الصفحة وحاول مرة ثانية.</CardContent></Card>
          )}
        </div>
      </details>
    </div>
  );
}