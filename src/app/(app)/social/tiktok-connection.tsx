import { Music2, CheckCircle2, LinkIcon, Unlink, ShieldCheck, ShieldAlert, Clock, Users, Heart, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { disconnectTiktokAction } from "@/lib/actions/social";
import { ConfirmAction } from "@/components/ui/confirm-action";

const PRIVACY_LABEL: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "للجميع",
  MUTUAL_FOLLOW_FRIENDS: "الأصدقاء",
  FOLLOWER_OF_CREATOR: "المتابعون",
  SELF_ONLY: "خاص",
};

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}م`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}ألف`;
  return String(n);
}

export function TiktokConnection({ status, creator }: { status: any; creator?: any }) {
  if (!status.configured) {
    return (
      <details className="mb-4 rounded-[10px] bg-amber-500/[0.08] px-4 py-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-extrabold text-amber-900 dark:text-amber-200 [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2"><ShieldAlert className="size-4" />ربط تيك توك ما انضبط للحين — النشر اليدوي يشتغل</span>
          <span aria-hidden className="text-muted-foreground">▾</span>
        </summary>
        <div className="pb-4 text-[13px] leading-relaxed text-muted-foreground">
          <p>أنشئ تطبيقاً في TikTok for Developers وأضِف <code className="font-mono">TIKTOK_CLIENT_KEY</code> و<code className="font-mono mx-1">TIKTOK_CLIENT_SECRET</code> في Coolify، وسجّل الرابطين:</p>
          <span dir="ltr" className="mt-2 block overflow-x-auto rounded-lg bg-card px-3 py-2 text-left font-mono text-[13px] text-foreground">{status.redirectUri}</span>
          <span dir="ltr" className="mt-2 block overflow-x-auto rounded-lg bg-card px-3 py-2 text-left font-mono text-[13px] text-foreground">{status.webhookUrl}</span>
        </div>
      </details>
    );
  }

  if (!status.connected) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex size-11 items-center justify-center rounded-xl bg-black text-white"><Music2 className="size-6" /></span>
          <div className="min-w-0">
            <div className="text-sm font-semibold">تيك توك ما انربط للحين</div>
            <div className="text-[13px] text-muted-foreground">اربط حساب الأعمال لنشر المحتوى. رابط التحويل المسجّل: <span dir="ltr" className="font-mono">{status.redirectUri}</span></div>
          </div>
        </div>
        <Button asChild style={{ background: "#010101" }} className="text-white hover:brightness-125">
          <a href="/api/tiktok/auth"><LinkIcon className="size-4" />ربط حساب تيك توك</a>
        </Button>
      </div>
    );
  }

  const privacyOptions: string[] = creator?.privacy_level_options ?? [];
  return (
    <div className="mb-4 rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          {status.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={status.avatarUrl} alt="" className="size-11 rounded-xl object-cover" />
          ) : (
            <span className="flex size-11 items-center justify-center rounded-xl bg-black text-white"><Music2 className="size-6" /></span>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <CheckCircle2 className="size-4 text-emerald-500" />{status.nickname || "حساب تيك توك"}
              {status.isVerified ? <BadgeCheck className="size-4 text-sky-500" /> : null}
            </div>
            <div className="flex items-center gap-3 mt-0.5 text-[13px] text-muted-foreground tabular-nums">
              {status.followerCount != null ? <span className="inline-flex items-center gap-1"><Users className="size-3" />{fmt(status.followerCount)} متابِع</span> : null}
              {status.likesCount != null ? <span className="inline-flex items-center gap-1"><Heart className="size-3" />{fmt(status.likesCount)} إعجاب</span> : null}
            </div>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              {status.hasUpload ? <Badge variant="success">رفع المسودات</Badge> : null}
              {status.hasPublish ? <Badge variant="info">نشر مباشر</Badge> : <Badge variant="muted">النشر المباشر مو مفعل</Badge>}
            </div>
          </div>
        </div>
        <ConfirmAction
          action={disconnectTiktokAction}
          title="فصل حساب TikTok"
          consequence="تُحذف رموز الربط من المنصة ويتوقف النشر الآلي حتى تعيد الربط. منشوراتك في TikTok لا تتأثر."
          confirmLabel="نعم، افصل"
          variant="destructive"
          trigger={<Button type="button" variant="ghost" size="sm" className="min-h-11 text-muted-foreground"><Unlink className="size-4" />فصل الحساب</Button>}
        />
      </div>

      {creator ? (
        <details className="mt-3 border-t border-border/60 pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center text-[13px] font-bold text-primary [&::-webkit-details-marker]:hidden">تفاصيل الحساب والخصوصية</summary>
          <div className="flex items-center gap-4 flex-wrap pb-2 text-[13px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><ShieldCheck className="size-3.5 text-emerald-500" />الخصوصية المتاحة: {privacyOptions.map((p) => PRIVACY_LABEL[p] ?? p).join("، ") || "—"}</span>
          {typeof creator.max_video_post_duration_sec === "number" ? (
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />أقصى مدة فيديو: {Math.floor(creator.max_video_post_duration_sec / 60)}د</span>
          ) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}
