"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Globe, Mail, Phone, MessageCircle, Megaphone, Archive, ArchiveRestore, Pencil, Trash2, X, Loader2, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FitBadge } from "@/lib/labels";
import { EditCompany } from "./[id]/edit-company";
import { DeleteCompany } from "./[id]/delete-company";
import { archiveCompanyAction, bulkArchiveCompaniesAction, bulkAddCompaniesToCampaignAction } from "@/lib/actions/companies";

/** The reachable channels a company has, as filled/empty chips. */
function Channels({ c }: { c: any }) {
  const items = [
    { on: !!(c.email || c.salesEmail), icon: Mail, label: "بريد" },
    { on: !!(c.phone || c.mobile), icon: Phone, label: "هاتف" },
    { on: !!c.whatsapp, icon: MessageCircle, label: "واتساب" },
    { on: !!c.website, icon: Globe, label: "موقع" },
  ];
  return (
    <div className="flex items-center gap-1">
      {items.map((it, i) => {
        const Icon = it.icon;
        return (
          <span
            key={i}
            title={it.label}
            className={
              "flex size-6 items-center justify-center rounded-lg " +
              (it.on ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground/35")
            }
          >
            <Icon className="size-3" />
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
  const [confirmArchive, setConfirmArchive] = useState(false);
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
      <label className="mb-3 flex w-fit cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground select-none hover:bg-accent/50">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={toggleAll}
          aria-label="تحديد كل الشركات في الصفحة"
          className="size-3.5 accent-[hsl(var(--primary))]"
        />
        {selected.size ? `محدّد ${selected.size} في هذه الصفحة` : `تحديد كل هذه الصفحة (${companies.length})`}
      </label>

      {/* Card grid */}
      <div className="grid grid-cols-1 gap-3 pb-2 sm:grid-cols-2 xl:grid-cols-3 stagger">
        {companies.map((c) => {
          const name = c.nameAr || c.nameEn || "—";
          const isSel = selected.has(c.id);
          const source = c.campaigns?.length ? c.campaigns.map((cm: any) => cm.name).join("، ") : c.discoverySource;
          const pct = Math.max(0, Math.min(100, c.dataCompleteness ?? 0));
          return (
            <div
              key={c.id}
              className={
                "group animate-in relative flex flex-col overflow-hidden rounded-2xl border bg-card p-4 pb-5 card-elev transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card " +
                (isSel ? "border-primary/50 ring-1 ring-primary/25" : "border-border/70 hover:border-primary/40")
              }
            >
              {/* Full-card navigation overlay */}
              <Link href={`/targeting/${c.id}`} aria-label={`فتح الشركة: ${name}`} className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-none" />

              {/* Top: select + fit */}
              <div className="relative z-10 mb-3 flex items-start justify-between gap-2">
                <input
                  type="checkbox"
                  checked={isSel}
                  onChange={() => toggle(c.id)}
                  aria-label={`تحديد ${name}`}
                  className="size-4 shrink-0 accent-[hsl(var(--primary))]"
                />
                <FitBadge rating={c.fitRating} />
              </div>

              {/* Identity */}
              <div className="pointer-events-none relative flex items-start gap-3">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-lg font-extrabold text-primary ring-1 ring-primary/10">
                  {String(name).trim().charAt(0) || "؟"}
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="truncate text-sm font-bold leading-tight group-hover:text-primary transition-colors">{name}</div>
                  <div className="mt-1 truncate text-xs text-muted-foreground">
                    {[c.sector, c.city, c.country].filter(Boolean).join(" · ") || "—"}
                  </div>
                  {source ? (
                    <div className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground/80">
                      <Megaphone className="size-3 shrink-0 opacity-70" />
                      <span className="truncate">{source}</span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Footer: channels + opportunities */}
              <div className="pointer-events-none relative mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                <Channels c={c} />
                <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-muted-foreground">
                  <Target className="size-3 text-primary" />
                  {c._count.opportunities} فرصة
                </span>
                <span className="text-xs font-semibold text-primary">فتح الشركة</span>
              </div>

              {/* Hover actions */}
              <div className="absolute bottom-3 left-3 z-10 flex items-center rounded-lg bg-card/90 opacity-100 shadow-sm ring-1 ring-border/60 backdrop-blur transition-opacity focus-within:opacity-100 md:opacity-0 md:group-hover:opacity-100">
                <form action={archiveCompanyAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="archived" value={archived ? "false" : "true"} />
                  <Button type="submit" variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-foreground" aria-label={archived ? "استعادة" : "أرشفة"} title={archived ? "إعادة للنشاط" : "أرشفة"}>
                    {archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
                  </Button>
                </form>
                <EditCompany company={c} trigger={<Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label="تعديل"><Pencil className="size-3.5" /></Button>} />
                <DeleteCompany id={c.id} trigger={<Button variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-destructive" aria-label="حذف"><Trash2 className="size-3.5" /></Button>} />
              </div>

              {/* Data-completeness strip along the bottom edge */}
              <div className="absolute inset-x-0 bottom-0 h-1 bg-muted/60" title={`اكتمال البيانات ${pct}%`}>
                <div className={"h-full " + (pct >= 80 ? "bg-emerald-500/70" : pct >= 50 ? "bg-primary/60" : "bg-amber-500/60")} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky bulk action bar */}
      {selected.size ? (
        <div className="sticky bottom-20 md:bottom-3 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-primary/30 bg-card/95 px-3.5 py-2.5 shadow-pop backdrop-blur card-elev">
          <span className="text-sm font-semibold">محدّد {selected.size}</span>
          <span className="h-5 w-px bg-border" />
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setConfirmArchive(true)} className="min-h-11">
            {pending ? <Loader2 className="size-4 animate-spin" /> : archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
            {archived ? "استعادة" : "أرشفة"} المحدّد
          </Button>
          <div className="flex items-center gap-1.5">
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              aria-label="اختر حملة"
              className="min-h-11 rounded-lg border border-border bg-background px-2.5 text-sm"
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
      <Dialog open={confirmArchive} onOpenChange={setConfirmArchive}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{archived ? "استعادة" : "أرشفة"} {selected.size} شركة</DialogTitle>
            <DialogDescription>
              ما سيحدث: {archived
                ? `تعود ${selected.size} شركة محددة في هذه الصفحة إلى القائمة النشطة.`
                : `تختفي ${selected.size} شركة محددة في هذه الصفحة من القائمة النشطة وتذهب للمؤرشفة — لا تُحذف، ويمكن استعادتها.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-start gap-2 pt-1">
            <Button type="button" variant="destructive" className="min-h-11" disabled={pending} onClick={() => { setConfirmArchive(false); runArchive(); }}>
              نعم، {archived ? "استعد" : "أرشف"} {selected.size}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirmArchive(false)}>إلغاء</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
