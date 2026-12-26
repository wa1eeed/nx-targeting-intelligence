"use client";
import { useEffect, useState } from "react";
import { Volume2, VolumeX, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playSound, setSoundsMuted, soundsMuted, type SoundKind } from "@/lib/sounds";

const DEMOS: { kind: SoundKind; label: string }[] = [
  { kind: "sent", label: "إرسال" },
  { kind: "received", label: "استقبال" },
  { kind: "reply", label: "رد عميل" },
  { kind: "alert", label: "تنبيه يستحق" },
];

/** Sound on/off for this browser + preview of each cue. */
export function SoundSettings() {
  const [muted, setMuted] = useState(false);
  useEffect(() => { setMuted(soundsMuted()); }, []);
  const toggle = () => {
    const next = !muted;
    setMuted(next);
    setSoundsMuted(next);
    if (!next) playSound("success");
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-bold leading-[1.45]">أصوات تفاعلية احترافية</div>
          <p className="text-xs leading-[1.6] text-muted-foreground">
            نغمة قصيرة هادئة عند الإرسال والاستقبال ورد العميل والتنبيهات المستحقة فقط، مع الإشعار أعلى الصفحة.
            الإعداد لهذا المتصفح.
          </p>
        </div>
        <Button type="button" variant={muted ? "outline" : "default"} className="min-h-11" onClick={toggle} aria-pressed={!muted}>
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          {muted ? "الصوت مكتوم — شغّله" : "الصوت يعمل — اكتمه"}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {DEMOS.map((d) => (
          <Button key={d.kind} type="button" size="sm" variant="outline" className="min-h-11" disabled={muted} onClick={() => playSound(d.kind)}>
            <Play className="size-4" />تجربة: {d.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
