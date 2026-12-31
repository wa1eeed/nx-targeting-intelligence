"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, Eye, Link2, Unlink, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { setLandingCampaignAction } from "@/lib/actions/landing-pages";
import { trackedLandingUrl } from "@/lib/landing-sections";

type Linked = { id: string; title: string; slug: string; status: string; views: number };
type Linkable = { id: string; title: string; slug: string; status: string };

export function CampaignLandingPages({ campaignId, linked, linkable }: { campaignId: string; linked: Linked[]; linkable: Linkable[] }) {
  const [pending, start] = useTransition();
  const [pick, setPick] = useState("");

  const attach = () => {
    if (!pick) return;
    const id = pick;
    setPick("");
    start(() => setLandingCampaignAction(id, campaignId, campaignId));
  };
  const detach = (id: string) => start(() => setLandingCampaignAction(id, null, campaignId));

  return (
    <div className="space-y-3">
      {linked.length ? (
        linked.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border bg-background/60 p-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-semibold">{p.title}</span>
                <Badge variant={p.status === "published" ? "success" : "muted"}>{p.status === "published" ? "منشورة" : "مسودة"}</Badge>
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-[12px] text-muted-foreground">
                <Link href={`/landing/${p.slug}`} target="_blank" dir="ltr" className="inline-flex items-center gap-1 font-mono text-primary hover:underline">
                  /landing/{p.slug}<ExternalLink className="size-3" />
                </Link>
                <span className="inline-flex items-center gap-1"><Eye className="size-3.5" />{p.views.toLocaleString("en")} زيارة</span>
                <button type="button" className="inline-flex min-h-11 items-center font-bold text-primary hover:underline"
                  onClick={() => navigator.clipboard.writeText(trackedLandingUrl(window.location.origin, p.slug, campaignId))}>
                  نسخ رابط التتبع لرسائل الحملة
                </button>
              </div>
            </div>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => detach(p.id)} className="text-muted-foreground">
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Unlink className="size-4" />}فكّ الربط
            </Button>
          </div>
        ))
      ) : (
        <p className="text-sm text-muted-foreground">ما فيه صفحة هبوط مرتبطة بهالحملة للحين.</p>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t pt-3">
        {linkable.length ? (
          <>
            <Select value={pick} onChange={(e) => setPick(e.target.value)} className="w-56">
              <option value="">اختر صفحة لربطها…</option>
              {linkable.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Select>
            <Button size="sm" disabled={pending || !pick} onClick={attach}><Link2 className="size-4" />ربط</Button>
          </>
        ) : (
          <span className="text-[12px] text-muted-foreground">ما فيه صفحات فاضية للربط.</span>
        )}
        <Link href="/landing-pages" className="inline-flex items-center gap-1 text-[12px] text-primary hover:underline"><Plus className="size-3.5" />إنشاء صفحة جديدة</Link>
      </div>
    </div>
  );
}
