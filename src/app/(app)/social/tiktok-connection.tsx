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
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.05] p-4 mb-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-600 dark:text-amber-400 mb-1.5">
          <ShieldAlert className="size-4" />التطبيق غير مهيأ
        </div>
        <p className="text-[12px] text-muted-foreground leading-relaxed">
          أنشئ تطبيقاً في TikTok for Developers وأضِف <code className="font-mono">TIKTOK_CLIENT_KEY</code> و
          <code className="font-mono mx-1">TIKTOK_CLIENT_SECRET</code> في Coolify. سجّل رابط التحويل:
          <span dir="ltr" className="font-mono block mt-1 text-foreground">{status.redirectUri}</span>
          <span className="block mt-1">ورابط الـ Webhook (للإشعارات الفورية):</span>
          <span dir="ltr" className="font-mono block text-foreground">{status.webhookUrl}</span>
        </p>
      </div>
    );
  }

  if (!status.connected) {
    return (
      <div className="rounded-2xl border border-border/70 bg-card p-4 mb-5 flex items-center justify-between gap-4 flex-wrap card-elev">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex size-11 items-center justify-center rounded-xl bg-black text-white"><Music2 className="size-6" /></span>
          <div className="min-w-0">
            <div className="text-sm font-semibold">تيك توك غير مربوط</div>
            <div className="text-[11px] text-muted-foreground">اربط حساب الأعمال لنشر المحتوى. رابط التحويل المسجّل: <span dir="ltr" className="font-mono">{status.redirectUri}</span></div>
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
    <div className="rounded-2xl border border-border/70 bg-card p-4 mb-5 card-elev">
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
            <div className="flex items-center gap-3 mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {status.followerCount != null ? <span className="inline-flex items-center gap-1"><Users className="size-3" />{fmt(status.followerCount)} متابِع</span> : null}
              {status.likesCount != null ? <span className="inline-flex items-center gap-1"><Heart className="size-3" />{fmt(status.likesCount)} إعجاب</span> : null}
            </div>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              {status.hasUpload ? <Badge variant="success">رفع المسودات</Badge> : null}
              {status.hasPublish ? <Badge variant="info">نشر مباشر</Badge> : <Badge variant="muted">نشر مباشر غير مُفعّل</Badge>}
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
        <div className="mt-3 pt-3 border-t border-border/60 flex items-center gap-4 flex-wrap text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><ShieldCheck className="size-3.5 text-emerald-500" />الخصوصية المتاحة: {privacyOptions.map((p) => PRIVACY_LABEL[p] ?? p).join("، ") || "—"}</span>
          {typeof creator.max_video_post_duration_sec === "number" ? (
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />أقصى مدة فيديو: {Math.floor(creator.max_video_post_duration_sec / 60)}د</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
