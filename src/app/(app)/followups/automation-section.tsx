import { Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScheduledSends } from "@/components/outreach/scheduled-sends";
import { getScheduledSends } from "@/lib/services/outreach-journey";
import { getEmailSignature } from "@/lib/services/settings";

export async function AutomationSection() {
  const [sends, signature] = await Promise.all([getScheduledSends(), getEmailSignature()]);
  const overdue = sends.filter((s) => s.overdue).length;
  const autoSend = sends.filter((s) => s.action === "auto_send").length;

  return (
    <div>
      <div className="grid grid-cols-3 gap-3 mb-5">
        {[
          { label: "إرسالات مجدولة", value: sends.length, cls: "text-primary" },
          { label: "إرسال آلي", value: autoSend, cls: "text-emerald-600 dark:text-emerald-400" },
          { label: "تجاوزت موعدها", value: overdue, cls: "text-amber-600 dark:text-amber-400" },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-border/70 bg-card px-4 py-3 card-elev">
            <div className={`text-2xl font-extrabold tabular-nums ${k.cls}`}>{k.value}</div>
            <div className="text-[11px] text-muted-foreground mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Send className="size-4 text-primary" />ما سيرسله المحرّك تالياً
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <ScheduledSends items={sends} signature={signature} showCampaign runNow />
        </CardContent>
      </Card>
    </div>
  );
}
