"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Globe, Mail, Phone, MessageCircle, Megaphone, Archive, ArchiveRestore, Pencil, Trash2, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompletenessBar } from "@/components/ui/completeness-bar";
import { QualificationBar } from "@/components/qualification-bar";
import { FitBadge } from "@/lib/labels";
import { EditCompany } from "./[id]/edit-company";
import { DeleteCompany } from "./[id]/delete-company";
import { archiveCompanyAction, bulkArchiveCompaniesAction, bulkAddCompaniesToCampaignAction } from "@/lib/actions/companies";

function ChannelDots({ c }: { c: any }) {
  const items = [
    { on: !!c.website, icon: Globe, label: "موقع" },
    { on: !!(c.email || c.salesEmail), icon: Mail, label: "بريد" },
    { on: !!(c.phone || c.mobile), icon: Phone, label: "هاتف" },
    { on: !!c.whatsapp, icon: MessageCircle, label: "واتساب" },
  ];
  return (
    <div className="flex items-center gap-1.5">
      {items.map((it, i) => {
        const Icon = it.icon;
        return (
          <span key={i} title={it.label} className={it.on ? "text-primary" : "text-muted-foreground/30"}>
            <Icon className="size-3.5" />
          </span>
        );
      })}
    </div>
  );
}

export function TargetingList({
  companies,
  bucket,
  campaigns,
}: {
  companies: any[];
  bucket: string;
  campaigns: { id: string; name: string }[];
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [campaignId, setCampaignId] = useState("");
  const [pending, start] = useTransition();
  const archived = bucket === "archived";

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const allOnPage = companies.map((c) => c.id);
  const allSelected = companies.length > 0 && allOnPage.every((id) => selected.has(id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(allOnPage));
  const clear = () => setSelected(new Set());
  const ids = Array.from(selected);

  const runArchive = () => start(async () => { await bulkArchiveCompaniesAction(ids, !archived); clear(); });
  const runAddCampaign = () => {
    if (!campaignId) return;
    start(async () => { await bulkAddCompaniesToCampaignAction(ids, campaignId); clear(); });
  };

  return (
    <div>
      {/* Select-all header */}
      <label className="mb-2 flex cursor-pointer items-center gap-2.5 px-2.5 text-[11px] font-medium text-muted-foreground select-none">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={toggleAll}
          aria-label="تحديد كل الشركات في الصفحة"
          className="size-4 accent-[hsl(var(--primary))]"
        />
        {selected.size ? `محدّد ${selected.size}` : "تحديد الكل"}
      </label>

      <div className="space-y-1.5 pb-2">
        {companies.map((c) => {
          const name = c.nameAr || c.nameEn || "—";
          const isSel = selected.has(c.id);
          return (
            <div
              key={c.id}
              className={
                "animate-in flex items-center gap-2.5 rounded-xl border p-2.5 transition-all group " +
                (isSel ? "border-primary/40 bg-primary/[0.05]" : "border-transparent hover:border-border/70 hover:bg-accent/40")
              }
            >
              <input
                type="checkbox"
                checked={isSel}
                onChange={() => toggle(c.id)}
                aria-label={`تحديد ${name}`}
                className="size-4 shrink-0 accent-[hsl(var(--primary))]"
              />
              <Link href={`/targeting/${c.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold text-sm ring-1 ring-primary/10">
                  {String(name).trim().charAt(0) || "؟"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{name}</div>
                  <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {[c.sector, c.city, c.country].filter(Boolean).join(" · ") || "—"}
                  </div>
                  {c.campaigns?.length || c.discoverySource ? (
                    <div className="text-[11px] text-muted-foreground/90 truncate mt-0.5 flex items-center gap-1">
                      <Megaphone className="size-3 shrink-0 opacity-70" />
                      <span className="truncate">
                        {c.campaigns?.length ? c.campaigns.map((cm: any) => cm.name).join("، ") : c.discoverySource}
                      </span>
                    </div>
                  ) : null}
                  {/* Mobile: fit + channels on their own line so the name keeps a full line */}
                  <div className="mt-1.5 flex items-center gap-2 md:hidden">
                    <FitBadge rating={c.fitRating} />
                    <ChannelDots c={c} />
                    <span className="text-[11px] text-muted-foreground tabular-nums">{c._count.opportunities} فرصة</span>
                  </div>
                </div>
                <div className="hidden md:block w-20"><CompletenessBar value={c.dataCompleteness} /></div>
                <span className="hidden md:inline-flex"><ChannelDots c={c} /></span>
                <span className="hidden sm:inline text-[11px] text-muted-foreground w-14 text-left tabular-nums">{c._count.opportunities} فرصة</span>
                <span className="hidden lg:inline-flex"><QualificationBar compact fitScore={c.fitScore} qualification={c.qualification} hasOpportunity={c._count.opportunities > 0} /></span>
                <span className="hidden md:inline-flex"><FitBadge rating={c.fitRating} /></span>
              </Link>
              <div className="flex items-center shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <form action={archiveCompanyAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="archived" value={archived ? "false" : "true"} />
                  <Button type="submit" variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" aria-label={archived ? "استعادة" : "أرشفة"} title={archived ? "إعادة للنشاط" : "أرشفة"}>
                    {archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
                  </Button>
                </form>
                <EditCompany company={c} trigger={<Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label="تعديل"><Pencil className="size-3.5" /></Button>} />
                <DeleteCompany id={c.id} trigger={<Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label="حذف"><Trash2 className="size-3.5" /></Button>} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky bulk action bar */}
      {selected.size ? (
        <div className="sticky bottom-3 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-primary/30 bg-card/95 px-3.5 py-2.5 shadow-pop backdrop-blur card-elev">
          <span className="text-sm font-semibold">محدّد {selected.size}</span>
          <span className="h-5 w-px bg-border" />
          <Button size="sm" variant="outline" disabled={pending} onClick={runArchive}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
            {archived ? "استعادة" : "أرشفة"} المحدّد
          </Button>
          <div className="flex items-center gap-1.5">
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              aria-label="اختر حملة"
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-sm"
            >
              <option value="">إضافة لحملة…</option>
              {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Button size="sm" disabled={pending || !campaignId} onClick={runAddCampaign}>
              <Megaphone className="size-4" />إضافة
            </Button>
          </div>
          <Button size="sm" variant="ghost" className="ms-auto text-muted-foreground" onClick={clear}>
            <X className="size-4" />إلغاء التحديد
          </Button>
        </div>
      ) : null}
    </div>
  );
}
