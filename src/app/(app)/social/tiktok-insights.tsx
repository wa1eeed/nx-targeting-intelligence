import { Eye, Heart, MessageCircle, Share2, BarChart3, ExternalLink } from "lucide-react";
import { EmptyState } from "@/components/page-header";

function fmt(n: number): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}م`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}ألف`;
  return String(n);
}

/** Grid of the connected account's TikTok posts with engagement stats. */
export function TiktokInsights({ videos, error }: { videos: any[]; error?: string | null }) {
  if (error) {
    return (
      <div className="rounded-xl border border-border/70 bg-muted/20 px-3.5 py-3 text-[13px] text-muted-foreground" role="alert">
        تعذّر جلب أداء المنشورات. حدّث الصفحة، وإذا استمرت المشكلة تأكّد من صلاحية <code className="font-mono">video.list</code> عند الربط.
      </div>
    );
  }
  if (!videos.length) {
    return <EmptyState icon={<BarChart3 className="size-6" />} title="لا منشورات على الحساب بعد" description="انشر أول منشور ويظهر أداؤه هنا." />;
  }

  const totals = videos.reduce(
    (a, v) => ({ view: a.view + (v.view_count || 0), like: a.like + (v.like_count || 0), comment: a.comment + (v.comment_count || 0), share: a.share + (v.share_count || 0) }),
    { view: 0, like: 0, comment: 0, share: 0 },
  );

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-muted-foreground">مجموع آخر {videos.length} منشور على الحساب.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: "مشاهدات", value: totals.view, icon: Eye, cls: "text-primary" },
          { label: "إعجابات", value: totals.like, icon: Heart, cls: "text-rose-500" },
          { label: "تعليقات", value: totals.comment, icon: MessageCircle, cls: "text-emerald-700 dark:text-emerald-300" },
          { label: "مشاركات", value: totals.share, icon: Share2, cls: "text-amber-800 dark:text-amber-300" },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
              <div className={`text-xl font-extrabold tabular-nums ${k.cls} flex items-center gap-1.5`}><Icon className="size-4" />{fmt(k.value)}</div>
              <div className="text-[13px] text-muted-foreground mt-0.5">{k.label}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {videos.map((v) => (
          <a key={v.id} href={v.share_url} target="_blank" rel="noreferrer" className="group rounded-2xl border border-border/70 bg-card overflow-hidden card-elev hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
            <div className="relative aspect-[9/16] bg-muted">
              {v.cover_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={v.cover_image_url} alt={v.title || "منشور"} className="absolute inset-0 size-full object-cover" />
              ) : null}
              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 text-white px-2 py-0.5 text-[13px] backdrop-blur"><Eye className="size-3" />{fmt(v.view_count)}</span>
              <ExternalLink className="absolute top-2 left-2 size-3.5 text-white/0 group-hover:text-white/90 transition-colors" />
            </div>
            <div className="p-2.5">
              <p className="text-[13px] line-clamp-2 min-h-[2.4em]">{v.title || "—"}</p>
              <div className="mt-1.5 flex items-center justify-between text-[13px] text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1"><Heart className="size-3 text-rose-500" />{fmt(v.like_count)}</span>
                <span className="inline-flex items-center gap-1"><MessageCircle className="size-3" />{fmt(v.comment_count)}</span>
                <span className="inline-flex items-center gap-1"><Share2 className="size-3" />{fmt(v.share_count)}</span>
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
