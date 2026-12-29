import Link from "next/link";
import { Share2, Music2, Instagram, Ghost, Twitter, Image as ImageIcon, Video, Hash, Rocket, CheckCircle2, Undo2, Trash2, Info, Layers, RefreshCw, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Badge } from "@/components/ui/badge";
import { PageHeader, EmptyState } from "@/components/page-header";
import { Timestamp } from "@/components/ui/timestamp";
import { Pagination, parsePage, clampPage } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";
import { listSocialPosts, getSocialCounts, type SocialStatus, type SocialMedia } from "@/lib/services/social";
import { setSocialStatusAction, deleteSocialPostAction, refreshTiktokStatusAction, cancelSocialScheduleAction, retrySocialPostAction } from "@/lib/actions/social";
import { socialDisplayState, SOCIAL_STATE_LABEL } from "@/lib/social-state";
import { formatDateTime } from "@/lib/utils";
import { getTiktokStatus, queryCreatorInfo, listTiktokVideos } from "@/lib/services/tiktok";
import { PostEditor } from "./post-editor";
import { TiktokConnection } from "./tiktok-connection";
import { PublishToTiktok } from "./publish-tiktok";
import { TiktokInsights } from "./tiktok-insights";

export const dynamic = "force-dynamic";
export const metadata = { title: "TikTok" };

const PLATFORM: Record<string, { icon: any; label: string; color: string }> = {
  tiktok: { icon: Music2, label: "تيك توك", color: "#010101" },
  instagram: { icon: Instagram, label: "إنستغرام", color: "#e1306c" },
  snapchat: { icon: Ghost, label: "سناب شات", color: "#f7b500" },
  x: { icon: Twitter, label: "X", color: "#1d9bf0" },
};
const KIND_LABEL: Record<string, string> = { slideshow: "سلايدات", video: "فيديو", image: "صورة" };
const STATUS_VARIANT: Record<string, any> = {
  draft: "muted", ready: "info", scheduled: "info", processing: "warning", published: "success", failed: "danger",
};
const TABS: { key: string; label: string }[] = [
  { key: "all", label: "الكل" },
  { key: "draft", label: "مسودات" },
  { key: "ready", label: "جاهزة" },
  { key: "scheduled", label: "مجدولة" },
  { key: "failed", label: "فاشلة" },
  { key: "published", label: "منشورة" },
];

function PostCard({ p, tk }: { p: any; tk: any }) {
  const plat = PLATFORM[p.platform] ?? PLATFORM.tiktok;
  const PIcon = plat.icon;
  const media: SocialMedia[] = Array.isArray(p.media) ? p.media : [];
  const cover = media.find((m) => m.type === "image") ?? media[0];
  const hashtags: string[] = Array.isArray(p.hashtags) ? p.hashtags : [];
  const state = socialDisplayState(p);
  const sm = { label: SOCIAL_STATE_LABEL[state], variant: STATUS_VARIANT[state] };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      {/* 9:16 cover */}
      <div className="relative aspect-[9/16] bg-muted">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt={p.title ?? "منشور"} className="absolute inset-0 size-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-muted-foreground">
            {p.kind === "video" ? <Video className="size-8" /> : <ImageIcon className="size-8" />}
          </div>
        )}
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/60 text-white px-2 py-0.5 text-xs font-semibold backdrop-blur">
            <PIcon className="size-3" />{plat.label}
          </span>
        </div>
        <div className="absolute top-2 left-2"><Badge variant={sm.variant}>{sm.label}</Badge></div>
        {media.length > 1 ? (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/60 text-white px-2 py-0.5 text-xs backdrop-blur">
            <Layers className="size-3" />{media.length}
          </span>
        ) : null}
        <span className="absolute bottom-2 right-2 rounded-full bg-black/60 text-white px-2 py-0.5 text-xs backdrop-blur">{KIND_LABEL[p.kind] ?? p.kind}</span>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        {p.title ? <div className="truncate text-[15px] font-extrabold">{p.title}</div> : null}
        <p className="text-sm leading-relaxed line-clamp-4 whitespace-pre-wrap">{p.caption || "—"}</p>
        {hashtags.length ? (
          <div className="flex flex-wrap gap-1">
            {hashtags.slice(0, 8).map((h, i) => (
              <span key={i} className="inline-flex items-center gap-0.5 text-xs text-primary" dir="ltr"><Hash className="size-2.5" />{h.replace(/^#/, "")}</span>
            ))}
          </div>
        ) : null}
        {state === "scheduled" && p.scheduledAt ? (
          <p className="rounded-lg border border-primary/25 bg-primary/[0.05] px-2.5 py-1.5 text-xs font-semibold text-primary">
            يُنشر تلقائياً: {formatDateTime(p.scheduledAt)} — لا زر نشر الآن منعاً للنشر المزدوج.
          </p>
        ) : null}
        {state === "failed" ? (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-2.5 py-1.5 text-xs font-semibold text-destructive">
            سبب الفشل: {p.failureReason || "غير مسجّل (فشل قديم)"}
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs text-muted-foreground"><Timestamp value={p.updatedAt} /></span>
          <div className="flex items-center gap-0.5">
            {state === "draft" ? (
              <form action={setSocialStatusAction}>
                <input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="ready" />
                <Button type="submit" size="sm" variant="outline" className="min-h-11"><Rocket className="size-3.5" />جهّز</Button>
              </form>
            ) : null}
            {state === "ready" || state === "failed" ? (
              <>
                {tk.connected && p.platform === "tiktok" ? (
                  <PublishToTiktok
                    postId={p.id}
                    canDirect={tk.canDirect}
                    privacyOptions={tk.privacyOptions}
                    commentDisabled={tk.commentDisabled}
                    duetDisabled={tk.duetDisabled}
                    stitchDisabled={tk.stitchDisabled}
                  />
                ) : (
                  <ConfirmAction
                    action={setSocialStatusAction}
                    fields={{ id: p.id, status: "published" }}
                    title="أنا نشرته بنفسي"
                    consequence="هذا لا ينشر شيئاً على أي منصة — يعلّم المنشور داخل iSales فقط بأنك نشرته بنفسك خارجها."
                    confirmLabel="نعم، نشرته بنفسي"
                    trigger={<Button type="button" size="sm" variant="outline" className="min-h-11"><CheckCircle2 className="size-3.5" />نشرته يدوياً</Button>}
                  />
                )}
                <form action={setSocialStatusAction}>
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="draft" />
                  <Button type="submit" size="icon" variant="ghost" className="size-11 text-muted-foreground" aria-label="إرجاع لمسودة"><Undo2 className="size-3.5" /></Button>
                </form>
              </>
            ) : null}
            {state === "processing" && p.externalId ? (
              <form action={refreshTiktokStatusAction}>
                <input type="hidden" name="id" value={p.id} /><input type="hidden" name="publishId" value={p.externalId} />
                <Button type="submit" size="sm" variant="outline" className="min-h-11"><RefreshCw className="size-3.5" />حدث الحالة</Button>
              </form>
            ) : null}
            {state === "scheduled" ? (
              <ConfirmAction
                action={cancelSocialScheduleAction}
                fields={{ id: p.id }}
                title="إلغاء جدولة النشر"
                consequence="لن يُنشر المنشور تلقائياً في موعده، ويرجع إلى «جاهزة» لتنشره بنفسك متى أردت."
                confirmLabel="نعم، ألغِ الجدولة"
                trigger={<Button type="button" size="sm" variant="outline" className="min-h-11"><Undo2 className="size-3.5" />إلغاء الجدولة</Button>}
              />
            ) : null}
            {state === "failed" ? (
              <form action={retrySocialPostAction}>
                <input type="hidden" name="id" value={p.id} />
                <Button type="submit" size="sm" variant="outline" className="min-h-11"><RefreshCw className="size-3.5" />إعادة محاولة</Button>
              </form>
            ) : null}
            <PostEditor post={p} trigger={<Button size="icon" variant="ghost" className="size-11 text-muted-foreground" aria-label="تعديل"><ImageIcon className="size-3.5" /></Button>} />
            <ConfirmAction
              action={deleteSocialPostAction}
              fields={{ id: p.id }}
              title="حذف المنشور"
              consequence="يُحذف المنشور نهائياً من المنصة (لا يؤثر على ما نُشر فعلاً في TikTok). ما تقدر ترجعها."
              confirmLabel="نعم، احذف"
              variant="destructive"
              trigger={<Button type="button" size="icon" variant="ghost" className="size-11 text-muted-foreground hover:text-destructive" aria-label="حذف المنشور"><Trash2 className="size-4" /></Button>}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function SocialPage({ searchParams }: { searchParams: { status?: string; view?: string; page?: string } }) {
  const status = (["draft", "ready", "scheduled", "failed", "published"].includes(searchParams.status || "") ? searchParams.status : "all") as string;
  const pageReq = parsePage(searchParams.page);
  const [posts, counts, tiktok] = await Promise.all([
    listSocialPosts({ ...(status === "all" ? {} : { status: status as SocialStatus }), take: 24, skip: (pageReq - 1) * 24 }),
    getSocialCounts(),
    getTiktokStatus(),
  ]);
  const view = searchParams.view === "insights" && tiktok.connected ? "insights" : "posts";
  const creator = tiktok.connected ? (await queryCreatorInfo().catch(() => null))?.info ?? null : null;
  const insights = view === "insights" ? await listTiktokVideos().catch(() => ({ ok: false as const, error: "fetch_failed" })) : null;
  const tk = {
    connected: tiktok.connected,
    canDirect: tiktok.hasPublish,
    privacyOptions: (creator?.privacy_level_options as string[]) ?? ["SELF_ONLY"],
    commentDisabled: !!creator?.comment_disabled,
    duetDisabled: !!creator?.duet_disabled,
    stitchDisabled: !!creator?.stitch_disabled,
  };

  return (
    <div className="animate-in">
      <PageHeader
        icon={<Music2 className="size-5" />}
        title="TikTok"
        description="منشورات تيك توك اللي جهزها الذكاء الاصطناعي. راجعها قبل النشر."
        action={<PostEditor />}
      />

      <TiktokConnection status={tiktok} creator={creator} />

      <details className="mb-4 rounded-[10px] border border-border bg-card px-3.5 py-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-primary [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2"><Info className="size-4" />كيف يشتغل النشر؟</span>
          <span aria-hidden className="text-muted-foreground">▾</span>
        </summary>
        <p className="pb-3 text-sm leading-relaxed text-muted-foreground">
          المحتوى يوصل هنا مسودات للمراجعة. «مسودة في تيك توك» تنشرها بنقرة من التطبيق، و«النشر المباشر» يحتاج صلاحية النشر واجتياز مراجعة تيك توك، وقبلها يبقى المحتوى خاصاً.
        </p>
      </details>

      {tiktok.connected ? (
        <div className="mb-4 inline-flex items-center gap-1 rounded-[10px] border border-border bg-muted/70 p-1">
          <Link scroll={false} href="/social" className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm font-bold transition-colors", view === "posts" ? "bg-card text-primary shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground")}>
            <Layers className="size-4" />المنشورات
          </Link>
          <Link scroll={false} href="/social?view=insights" className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm font-bold transition-colors", view === "insights" ? "bg-card text-primary shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground")}>
            <BarChart3 className="size-4" />أداء الحساب
          </Link>
        </div>
      ) : null}

      {view === "insights" ? (
        <TiktokInsights videos={insights?.ok ? insights.videos ?? [] : []} error={insights && !insights.ok ? (insights as any).error : null} />
      ) : (
      <>
      <div className="mb-4 flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-[10px] border border-border bg-muted/70 p-1 sm:w-fit" aria-label="حالات المنشورات">
        {TABS.map((t) => {
          const active = status === t.key;
          const count = t.key === "all" ? counts.total : (counts as any)[t.key] ?? 0;
          return (
            <Link scroll={false}
              key={t.key}
              aria-current={active ? "page" : undefined}
              href={t.key === "all" ? "/social" : `/social?status=${t.key}`}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-bold transition-colors",
                active ? "bg-card text-primary shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              <span className={cn("num rounded-full px-1.5 text-xs font-bold", active ? "bg-accent text-primary" : "bg-muted-foreground/15")}>{count}</span>
            </Link>
          );
        })}
      </div>

      {posts.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {posts.map((p) => <PostCard key={p.id} p={p} tk={tk} />)}
        </div>
      ) : (
        <EmptyState
          icon={<Share2 className="size-6" />}
          title="لا منشورات بعد"
          description="سو منشور من زر «منشور جديد»، أو اطلب من الذكاء الاصطناعي يجهزه لك."
        />
      )}
      <Pagination total={(posts as any).total ?? posts.length} page={clampPage(pageReq, (posts as any).total ?? posts.length, 24)} pageSize={24} basePath="/social" params={{ status: status !== "all" ? status : undefined }} />
      </>
      )}
    </div>
  );
}
