"use client";
import { useState } from "react";
import { Input, Field, Select } from "@/components/ui/input";
import {
  SEND_DAY_LABELS, parseCampaignOverrides, resolveEffectiveScheduling,
  sendDaysLabel, type SchedulingConfig,
} from "@/lib/services/scheduling";

type RowDef = {
  key: "campaignDailyLimit" | "campaignHourlyLimit" | "windowStart" | "windowEnd" | "spacingMinutes" | "cooldownHours" | "bulkBatchSize";
  label: string;
  hint: string;
  type: "number" | "time";
  min?: number;
  max?: number;
};

const ROWS: RowDef[] = [
  { key: "campaignDailyLimit", label: "الحد اليومي لهالحملة بس (رسالة/يوم)", hint: "يخص هالحملة وحدها. اللي يمشي فعلياً هو الأصغر بينه وبين «أقصى رسائل استهداف باليوم من كل الحملات» في الإعدادات. صفر يعني لا إرسال لهالحملة.", type: "number", min: 0, max: 5000 },
  { key: "campaignHourlyLimit", label: "الحد الساعي لهالحملة", hint: "صفر = بدون حد ساعي.", type: "number", min: 0, max: 1000 },
  { key: "windowStart", label: "نبدأ الإرسال من", hint: "بتوقيت الرياض.", type: "time" },
  { key: "windowEnd", label: "نوقف الإرسال عند", hint: "بعدها تنتظر الرسائل لبكرة.", type: "time" },
  { key: "spacingMinutes", label: "التباعد الآلي (دقائق)", hint: "بين الإرسالات الآلية لهالحملة.", type: "number", min: 0, max: 1440 },
  { key: "cooldownHours", label: "الانتظار لنفس العميل المحتمل (ساعات)", hint: "بين رسالتين لنفس العميل المحتمل.", type: "number", min: 0, max: 1440 },
  { key: "bulkBatchSize", label: "حجم دفعة الجماعي", hint: "أقصى رسائل بضغطة جماعية وحدة.", type: "number", min: 1, max: 500 },
];

/** Per-field inheritance: «يرث العام» shows the effective global value,
 *  «مخصص» enables the campaign's own value. Only custom keys are saved. */
export function CampaignSchedulingFields({
  scheduling,
  overridesRaw,
}: {
  scheduling: SchedulingConfig;
  overridesRaw: unknown;
}) {
  const overrides = parseCampaignOverrides(overridesRaw);
  const eff = resolveEffectiveScheduling(scheduling, overridesRaw);
  const [custom, setCustom] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const r of ROWS) init[r.key] = overrides[r.key] !== undefined;
    init.sendDays = overrides.sendDays !== undefined;
    return init;
  });

  return (
    <div className="space-y-4">
      <p className="rounded-[10px] bg-accent/60 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground">
        <b className="text-foreground">إعدادات جدولة الإرسال</b> — حدود مفروضة فعلياً على خروج الرسائل (رسالة/يوم وساعة ونافذة وتباعد).
        لا تخلطها مع <b className="text-foreground">«عدد العملاء المحتملين في كل جولة تشغيل»</b> في معايير الاستهداف: ذاك عدد عملاء محتملين يُبحثون بالتشغيل الواحد، ولا يقيّد الإرسال.
        كل قيمة هنا <b className="text-foreground">ترث العام</b> من إعدادات الجدولة أو <b className="text-foreground">تخصصها</b> لهالحملة، والقيمة الفعلية ظاهرة جنب كل حقل.
      </p>
      <div className="grid md:grid-cols-2 gap-4">
        {ROWS.map((r) => {
          const isCustom = !!custom[r.key];
          const globalValue = String((scheduling as any)[r.key]);
          const effectiveValue = String((eff as any)[r.key]);
          return (
            <div key={r.key} className="space-y-1.5">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Field label={r.label} hint={r.hint} htmlFor={`sched-${r.key}`}>
                    <Input
                      id={`sched-${r.key}`}
                      name={`sched_${r.key}`}
                      type={r.type}
                      min={r.min}
                      max={r.max}
                      defaultValue={effectiveValue}
                      disabled={!isCustom}
                    />
                  </Field>
                </div>
                <div className="w-36 shrink-0">
                  <Field label="المصدر" htmlFor={`sched-${r.key}-mode`}>
                    <Select
                      id={`sched-${r.key}-mode`}
                      name={`sched_${r.key}_mode`}
                      value={isCustom ? "custom" : "inherit"}
                      onChange={(e) => setCustom((c) => ({ ...c, [r.key]: e.target.value === "custom" }))}
                    >
                      <option value="inherit">يرث العام: {globalValue}</option>
                      <option value="custom">مخصص</option>
                    </Select>
                  </Field>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                الفعلي الحين: <b className="text-foreground tabular-nums">{effectiveValue}</b>
                {isCustom ? " (مخصص لهالحملة)" : " (من العام)"}
                {r.key === "campaignDailyLimit" ? (
                  <> — وبعد مجموع كل الحملات ({scheduling.globalDailyLimit}/يوم) أقصى ما تطلعه هالحملة فعلياً:{" "}
                    <b className="text-foreground tabular-nums">{Math.min(eff.campaignDailyLimit, scheduling.globalDailyLimit)}</b> رسالة/يوم
                    {scheduling.globalDailyLimit < eff.campaignDailyLimit ? " (المجموع العام هو الأصغر)" : eff.campaignDailyLimit < scheduling.globalDailyLimit ? " (حد هالحملة هو الأصغر)" : " (الحدين متساويين)"}
                  </>
                ) : null}
              </p>
            </div>
          );
        })}
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">أيام الإرسال لهالحملة</legend>
        <div className="mb-2 flex items-center gap-3">
          <div className="w-52">
            <Field label="المصدر" htmlFor="sched-sendDays-mode">
              <Select
                id="sched-sendDays-mode"
                name="sched_sendDays_mode"
                value={custom.sendDays ? "custom" : "inherit"}
                onChange={(e) => setCustom((c) => ({ ...c, sendDays: e.target.value === "custom" }))}
              >
                <option value="inherit">يرث العام: {sendDaysLabel(scheduling.sendDays)}</option>
                <option value="custom">مخصص</option>
              </Select>
            </Field>
          </div>
          <p className="text-xs text-muted-foreground pt-5">
            الفعلي الحين: <b className="text-foreground">{sendDaysLabel(eff.sendDays)}</b>
            {custom.sendDays ? " (مخصص)" : " (من العام)"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {SEND_DAY_LABELS.map((label, day) => (
            <label
              key={day}
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-input bg-card px-3.5 text-sm font-bold has-[:checked]:border-primary has-[:checked]:bg-accent has-[:checked]:text-primary has-[:disabled]:opacity-50"
            >
              <input
                type="checkbox"
                name="sched_sendDays"
                value={day}
                defaultChecked={eff.sendDays.includes(day)}
                disabled={!custom.sendDays}
                className="size-4 accent-[hsl(var(--primary))]"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
