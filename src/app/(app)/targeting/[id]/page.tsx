import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Globe,
  Mail,
  Phone,
  Smartphone,
  MessageCircle,
  MapPin,
  Users,
  Target,
  Sparkles,
  Link2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FitBadge, OpportunityStatusBadge, PriorityBadge, EmailStatusBadge } from "@/lib/labels";
import { formatDate, formatDateTime } from "@/lib/utils";
import { getCompany } from "@/lib/services/companies";
import { AddContact } from "./add-contact";
import { AddOpportunity } from "./add-opportunity";

export const dynamic = "force-dynamic";

function Row({ icon, label, value, href }: { icon: React.ReactNode; label: string; value?: string | null; href?: string }) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-2.5 text-sm py-1.5">
      <span className="text-muted-foreground shrink-0">{icon}</span>
      <span className="text-muted-foreground w-28 shrink-0">{label}</span>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" dir="ltr" className="text-primary hover:underline truncate">
          {value}
        </a>
      ) : (
        <span dir="auto" className="truncate">{value}</span>
      )}
    </div>
  );
}

export default async function CompanyProfile({ params }: { params: { id: string } }) {
  const c = await getCompany(params.id);
  if (!c) notFound();

  const sources = Array.isArray(c.dataSources) ? (c.dataSources as any[]) : [];

  return (
    <div>
      <Link href="/targeting" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowRight className="size-4" />
        عودة إلى الاستهداف
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold">{c.nameAr || c.nameEn}</h1>
            <FitBadge rating={c.fitRating} />
            <Badge variant="muted">{c.dataCompleteness}٪ اكتمال البيانات</Badge>
          </div>
          {c.nameAr && c.nameEn ? <p className="text-sm text-muted-foreground mt-1" dir="ltr">{c.nameEn}</p> : null}
          <p className="text-sm text-muted-foreground mt-1">
            {[c.sector, c.activity].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>بيانات التواصل</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/60">
              <Row icon={<MapPin className="size-4" />} label="الموقع" value={[c.city, c.region, c.country].filter(Boolean).join("، ")} />
              <Row icon={<Globe className="size-4" />} label="الموقع" value={c.website} href={c.website ? (c.website.startsWith("http") ? c.website : `https://${c.website}`) : undefined} />
              <Row icon={<Mail className="size-4" />} label="بريد رئيسي" value={c.email} href={c.email ? `mailto:${c.email}` : undefined} />
              <Row icon={<Mail className="size-4" />} label="بريد المبيعات" value={c.salesEmail} href={c.salesEmail ? `mailto:${c.salesEmail}` : undefined} />
              <Row icon={<Mail className="size-4" />} label="بريد المشتريات" value={c.procurementEmail} href={c.procurementEmail ? `mailto:${c.procurementEmail}` : undefined} />
              <Row icon={<Phone className="size-4" />} label="هاتف" value={c.phone} />
              <Row icon={<Smartphone className="size-4" />} label="جوال" value={c.mobile} />
              <Row icon={<MessageCircle className="size-4" />} label="واتساب" value={c.whatsapp} href={c.whatsappLink || undefined} />
              <Row icon={<Link2 className="size-4" />} label="السجل التجاري" value={c.commercialReg} />
              <Row icon={<Users className="size-4" />} label="الحجم" value={c.companySize} />
              <Row icon={<Link2 className="size-4" />} label="تسجيل الموردين" value={c.supplierRegUrl} href={c.supplierRegUrl || undefined} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>المصادر والتحقق</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-muted-foreground mb-2">
                الاكتشاف: {c.discoverySource || "—"} · {formatDate(c.discoveredAt)}
              </div>
              {sources.length ? (
                <ul className="space-y-2">
                  {sources.map((s, i) => (
                    <li key={i} className="text-sm">
                      <a href={s.url} target="_blank" rel="noreferrer" dir="ltr" className="text-primary hover:underline break-all">
                        {s.label || s.url}
                      </a>
                      {s.verifiedAt ? <span className="text-[11px] text-muted-foreground"> · {formatDate(s.verifiedAt)}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">لا توجد مصادر مسجّلة بعد.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2 space-y-5">
          {c.claudeAnalysis ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="size-4 text-primary" />
                  تحليل Claude
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{c.claudeAnalysis}</p>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Target className="size-4 text-primary" />
                الفرص ({c.opportunities.length})
              </CardTitle>
              <AddOpportunity companyId={c.id} />
            </CardHeader>
            <CardContent>
              {c.opportunities.length ? (
                <div className="space-y-3">
                  {c.opportunities.map((o) => (
                    <div key={o.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="font-medium text-sm">{o.need}</div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground tabular-nums">{o.qualificationScore}٪</span>
                          <PriorityBadge priority={o.priority} />
                          <OpportunityStatusBadge status={o.status} />
                        </div>
                      </div>
                      {o.targetingReason ? <p className="text-xs text-muted-foreground leading-relaxed">{o.targetingReason}</p> : null}
                      {o.product ? <div className="text-xs mt-1">المنتج المناسب: <span className="text-foreground">{o.product}</span></div> : null}
                      {o.nextAction ? <div className="text-xs mt-1 text-muted-foreground">الإجراء التالي: {o.nextAction}{o.followupAt ? ` (${formatDate(o.followupAt)})` : ""}</div> : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا توجد فرص مرتبطة بعد.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Users className="size-4 text-primary" />
                جهات الاتصال ({c.contacts.length})
              </CardTitle>
              <AddContact companyId={c.id} />
            </CardHeader>
            <CardContent>
              {c.contacts.length ? (
                <div className="divide-y divide-border">
                  {c.contacts.map((ct) => (
                    <div key={ct.id} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-medium">{ct.name}</div>
                        <Badge variant="muted">{ct.emailEligibility === "Eligible" ? "بريد مؤهل" : ct.emailEligibility === "Unsubscribed" ? "ملغى الاشتراك" : "أهلية غير محددة"}</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">{[ct.title, ct.department].filter(Boolean).join(" · ")}</div>
                      <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3" dir="ltr">
                        {ct.email ? <span>{ct.email}</span> : null}
                        {ct.mobile ? <span>{ct.mobile}</span> : null}
                        {ct.whatsapp ? <span>wa: {ct.whatsapp}</span> : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا توجد جهات اتصال مسجّلة.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="size-4 text-primary" />
                المراسلات
              </CardTitle>
            </CardHeader>
            <CardContent>
              {c.emails.length ? (
                <div className="divide-y divide-border">
                  {c.emails.map((e) => (
                    <div key={e.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm truncate">{e.subject}</div>
                        <div className="text-[11px] text-muted-foreground" dir="ltr">
                          {e.direction === "Inbound" ? "← " : "→ "}{e.toEmail} · {formatDateTime(e.createdAt)}
                        </div>
                      </div>
                      <EmailStatusBadge status={e.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا توجد مراسلات مرتبطة بهذه الشركة.</p>
              )}
            </CardContent>
          </Card>

          {c.notes ? (
            <Card>
              <CardHeader><CardTitle>ملاحظات</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{c.notes}</p></CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
