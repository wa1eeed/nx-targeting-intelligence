"use client";
import { useState, useTransition } from "react";
import { Megaphone, Archive, ArchiveRestore, Pencil, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { EntityCard } from "@/components/ui/entity-card";
import { FitBadge } from "@/lib/labels";
import { EditCompany } from "./[id]/edit-company";
import { ContactChannelIcons } from "@/components/outreach/contact-channel-icons";
import { archiveCompanyAction, bulkArchiveCompaniesAction, bulkAddCompaniesToCampaignAction } from "@/lib/actions/companies";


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
      <label className="mb-2 flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-[16px] px-2 text-sm font-medium text-muted-foreground select-none hover:bg-[#046077]/[0.06]">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={toggleAll}
          aria-label="تحديد كل العملاء المحتملين في الصفحة"
          className="size-5 accent-[hsl(var(--primary))]"
        />
        {selected.size ? `محدّد ${selected.size} في هذه الصفحة` : "تحديد كل هذه الصفحة"}
      </label>

      <div className="space-y-2 pb-2">
        {companies.map((c) => {
          const name = c.nameAr || c.nameEn || "—";
          const isSel = selected.has(c.id);
          const source = c.campaigns?.length ? c.campaigns.map((cm: any) => cm.name).join("، ") : c.discoverySource;
          const incomplete = (c.dataCompleteness ?? 100) < 50;
          return (
            <div key={c.id} className="flex items-center gap-1">
              <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[16px] hover:bg-[#046077]/[0.06]">
                <input
                  type="checkbox"
                  checked={isSel}
                  onChange={() => toggle(c.id)}
                  aria-label={`تحديد ${name}`}
                  className="size-5 accent-[hsl(var(--primary))]"
                />
              </label>
              <EntityCard
                className={isSel ? "min-w-0 flex-1 rounded-[22px] border-primary/50 shadow-sm ring-1 ring-primary/25" : "min-w-0 flex-1 rounded-[22px] shadow-sm hover:border-primary/30"}
                href={`/targeting/${c.id}`}
                ariaLabel={`فتح ملف العميل المحتمل: ${name}`}
                leading={
                  <span className="hidden size-10 items-center justify-center text-xl font-extrabold text-[#046077] sm:flex">
                    {String(name).trim().charAt(0) || "؟"}
                  </span>
                }
                title={name}
                badge={<FitBadge rating={c.fitRating} />}
                context={[c.sector, c.city, c.country].filter(Boolean).join(" · ") || "—"}
                stats={[
                  { label: "قنوات التواصل", size: "xl", span: true, value: <ContactChannelIcons company={c} /> },
                  { label: "الفرص", size: "sm", value: c._count.opportunities },
                  {
                    label: "الحملة",
                    size: "lg",
                    value: incomplete ? (
                      <span className="font-semibold text-amber-800 dark:text-amber-300" title={source || undefined}>بيانات ناقصة</span>
                    ) : (
                      // Full campaign name stays in the tooltip; the
                      // column only truncates visually.
                      <span className="pointer-events-auto block truncate" title={source || undefined}>{source || "—"}</span>
                    ),
                  },
                ]}
                actions={
                  <span className="flex items-center">
                    <form action={archiveCompanyAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="archived" value={archived ? "false" : "true"} />
                      <Button type="submit" variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-foreground" aria-label={archived ? `استعادة ${name}` : `أرشفة ${name}`} title={archived ? "إعادة للنشاط" : "أرشفة"}>
                        {archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
                      </Button>
                    </form>
                    <EditCompany company={c} trigger={<Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`تعديل ${name}`}><Pencil className="size-4" /></Button>} />
                  </span>
                }
              />
            </div>
          );
        })}
      </div>

      {/* Sticky bulk action bar */}
      {selected.size ? (
        <div className="sticky bottom-20 md:bottom-3 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-[22px] border border-primary/30 bg-card/95 px-3.5 py-2.5 shadow-pop backdrop-blur card-elev">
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
              className="min-h-11 rounded-[16px] border border-border bg-background px-2.5 text-sm"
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
            <DialogTitle>{archived ? "استعادة" : "أرشفة"} {selected.size} عميل محتمل</DialogTitle>
            <DialogDescription>
              ما سيحدث: {archived
                ? `يعود ${selected.size} عميل محتمل محدد في هذه الصفحة إلى القائمة النشطة.`
                : `يختفي ${selected.size} عميل محتمل محدد في هذه الصفحة من القائمة النشطة ويذهب للمؤرشفة — لا يُحذف، ويمكن استعادته.`}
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
