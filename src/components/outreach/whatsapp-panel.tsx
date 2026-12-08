import { MessageCircle, Info, PhoneOff } from "lucide-react";
import { EmptyState } from "@/components/page-header";
import { Timeline } from "@/components/ui/timeline";

type Activity = { id: string; type: string; summary: string; createdAt: Date | string; source?: string | null };

/**
 * WhatsApp panel — intentionally lightweight. wa.me (click-to-chat) cannot track
 * delivery/read or auto-send, so this is a manual touch log + send action.
 * Full tracking/scheduling would need the WhatsApp Business Cloud API (later phase).
 */
export function WhatsAppPanel({
  waNumber,
  log,
  actionsSlot,
}: {
  waNumber?: string;
  log: Activity[];
  actionsSlot?: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2.5 text-[11px] text-muted-foreground leading-relaxed">
        <Info className="size-3.5 mt-0.5 shrink-0 text-[#25d366]" />
        واتساب عبر الويب (wa.me): إرسال يدوي بنقرة، بلا تتبّع تسليم/قراءة ولا جدولة آلية. التتبّع والإرسال الآلي الكامل عبر WhatsApp Business API — مرحلة قادمة.
      </div>

      {waNumber ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#25d366]/25 bg-[#25d366]/[0.05] px-3.5 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#25d366]/15 text-[#1da851]"><MessageCircle className="size-4.5" /></span>
            <div className="min-w-0">
              <div className="text-sm font-medium" dir="ltr">{waNumber}</div>
              <div className="text-[11px] text-muted-foreground">رقم الواتساب المسجّل</div>
            </div>
          </div>
          {actionsSlot ? <div className="flex items-center gap-1.5 shrink-0">{actionsSlot}</div> : null}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-border px-3.5 py-3 text-sm text-muted-foreground">
          <PhoneOff className="size-4" />لا رقم واتساب مسجّل لهذه الجهة.
          {actionsSlot ? <span className="ms-auto flex items-center gap-1.5">{actionsSlot}</span> : null}
        </div>
      )}

      <div>
        <h4 className="text-xs font-semibold text-muted-foreground mb-2">سجلّ تواصل الواتساب</h4>
        {log.length ? (
          <Timeline items={log} empty="لا تواصل واتساب مسجّل بعد." maxHeight="22rem" />
        ) : (
          <EmptyState icon={<MessageCircle className="size-6" />} title="لا تواصل واتساب بعد" description="عند تسجيل «تم التواصل واتساب» تظهر اللمسات هنا بترتيبها الزمني." />
        )}
      </div>
    </div>
  );
}
