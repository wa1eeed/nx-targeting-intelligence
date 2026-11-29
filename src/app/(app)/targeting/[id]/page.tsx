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
  Building2,
  FileText,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompletenessBar } from "@/components/ui/completeness-bar";
import { FitBadge, OpportunityStatusBadge, PriorityBadge, EmailStatusBadge } from "@/lib/labels";
import { formatDate, formatDateTime } from "@/lib/utils";
import { getCompany } from "@/lib/services/companies";
import { AddContact } from "./add-contact";
import { AddOpportunity } from "./add-opportunity";
import { EditCompany } from "./edit-company";

export const dynamic = "force-dynamic";

/** One contact channel tile — clickable when it has a value, muted when empty. */
function Channel({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
  href?: string;
}) {
  const has = !!value;
  const body = (
    <div
      className={`flex items-center gap-3 rounded-lg border p-3 transition-colors ${
        has ? "border-border hover:border-primary/50 hover:bg-accent" : "border-dashed border-border/70"
      }`}
    >
      <span className={has ? "text-primary" : "text-muted-foreground/50"}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[11px] text-muted-foreground">{label}</div>
        <div className={`text-sm truncate ${has ? "" : "text-muted-foreground/60"}`} dir={has ? "ltr" : "rtl"}>
          {value || "غير متوفر"}
        </div>
      </div>
    </div>
  );
  if (has && href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="block">
        {body}
      </a>
    );
  }
  return body;
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string | null }) {
  return (
    <div className="flex items-start gap-2.5 text-sm py-1.5">
      <span className="text-muted-foreground shrink-0 mt-0.5">{icon}</span>
      <span className="text-muted-foreground w-24 shrink-0">{label}</span>
      <span dir="auto" className={value ? "" : "text-muted-foreground/60"}>{value || "—"}</span>
    </div>
  );
}

export default async function CompanyProfile({ params }: { params: { id: string } }) {
  const c = await getCompany(params.id);
  if (!c) notFound();

  const sources = Array.isArray(c.dataSources) ? (c.dataSources as any[]) : [];
  const waHref = c.whatsappLink || (c.whatsapp ? `https://wa.me/${c.whatsapp.replace(/[^0-9]/g, "")}` : undefined);
  const siteHref = c.website ? (c.website.startsWith("http") ? c.website : `https://${c.website}`) : undefined;

  return (
    <div>
      <Link href="/targeting" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowRight className="size-4" />
        عودة إلى الاستهداف
      </Link>

      {/* Header */}
      <Card className="mb-5 overflow-hidden">
        <div className="h-1.5 bg-gradient-to-l from-primary/70 to-primary/20" />
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4 min-w-0">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Building2 className="size-7" />
              </div>
              <div className="min-w-0">
                <h1 className="text-2xl font-bold leading-tight">{c.nameAr || c.nameEn}</h1>
                {c.nameAr && c.nameEn ? <p className="text-sm text-muted-foreground mt-0.5" dir="ltr">{c.nameEn}</p> : null}
                <div className="flex items-center gap-2 flex-wrap mt-2">
                  <FitBadge rating={c.fitRating} />
                  {c.sector ? <Badge variant="secondary">{c.sector}</Badge> : null}
                  {c.city || c.country ? (
                    <Badge variant="muted">
                      <MapPin className="size-3 ml-1" />
                      {[c.city, c.country].filter(Boolean).join("، ")}
                    </Badge>
                  ) : null}
                  {c.companySize ? <Badge variant="muted"><Users className="size-3 ml-1" />{c.companySize}</Badge> : null}
                </div>
                {c.activity ? <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{c.activity}</p> : null}
              </div>
            </div>
            <div className="flex flex-col items-end gap-3">
              <EditCompany company={c} />
              <div className="w-44">
                <div className="text-[11px] text-muted-foreground mb-1 text-left">اكتمال البيانات</div>
                <CompletenessBar value={c.dataCompleteness} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Contact channels */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Phone className="size-4 text-primary" />قنوات التواصل</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <Channel icon={<Globe className="size-4" />} label="الموقع الإلكتروني" value={c.website} href={siteHref} />
                <Channel icon={<Mail className="size-4" />} label="البريد الرئيسي" value={c.email} href={c.email ? `mailto:${c.email}` : undefined} />
                <Channel icon={<Mail className="size-4" />} label="بريد المبيعات" value={c.salesEmail} href={c.salesEmail ? `mailto:${c.salesEmail}` : undefined} />
                <Channel icon={<Mail className="size-4" />} label="بريد المشتريات" value={c.procurementEmail} href={c.procurementEmail ? `mailto:${c.procurementEmail}` : undefined} />
                <Channel icon={<Phone className="size-4" />} label="الهاتف الثابت" value={c.phone} href={c.phone ? `tel:${c.phone}` : undefined} />
                <Channel icon={<Smartphone className="size-4" />} label="الجوال" value={c.mobile} href={c.mobile ? `tel:${c.mobile}` : undefined} />
                <Channel icon={<MessageCircle className="size-4" />} label="واتساب" value={c.whatsapp} href={waHref} />
                <Channel icon={<FileText className="size-4" />} label="السجل التجاري" value={c.commercialReg} />
              </div>
            </CardContent>
          </Card>

          {c.claudeAnalysis ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" />تحليل Claude</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{c.claudeAnalysis}</p>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2"><Target className="size-4 text-primary" />الفرص ({c.opportunities.length})</CardTitle>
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
              <CardTitle className="flex items-center gap-2"><Users className="size-4 text-primary" />جهات الاتصال ({c.contacts.length})</CardTitle>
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
                        {ct.email ? <a href={`mailto:${ct.email}`} className="hover:text-primary">{ct.email}</a> : null}
                        {ct.mobile ? <a href={`tel:${ct.mobile}`} className="hover:text-primary">{ct.mobile}</a> : null}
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
              <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />المراسلات</CardTitle>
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
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>معلومات</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border/60">
              <InfoRow icon={<MapPin className="size-4" />} label="العنوان" value={c.address || [c.city, c.region, c.country].filter(Boolean).join("، ")} />
              <InfoRow icon={<Users className="size-4" />} label="الحجم" value={c.companySize} />
              <InfoRow icon={<Building2 className="size-4" />} label="النشاط" value={c.activity} />
              <InfoRow icon={<Link2 className="size-4" />} label="تسجيل الموردين" value={c.supplierRegUrl} />
              <InfoRow icon={<Sparkles className="size-4" />} label="الاكتشاف" value={`${c.discoverySource || "—"} · ${formatDate(c.discoveredAt)}`} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>المصادر والتحقق</CardTitle></CardHeader>
            <CardContent>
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
