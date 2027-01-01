import { ShieldCheck, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { getBounceGuardState } from "@/lib/services/email-gate";
import { SCHEDULING_DEFAULTS, type SchedulingConfig } from "@/lib/services/scheduling";
import { saveDeliveryStopSettingsAction } from "@/lib/actions/settings";
import { bounceGauge } from "@/lib/countdown";

function Toggle({
  name, label, hint, defaultChecked,
}: { name: string; label: string; hint: string; defaultChecked: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-[18px] border border-border/70 bg-background px-3.5 py-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 size-4 shrink-0 accent-[hsl(var(--primary))]" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-[13px] leading-relaxed text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}

function Num({
  name, label, hint, value, min = 0, max, step,
}: { name: string; label: string; hint: string; value: number; min?: number; max?: number; step?: string }) {
  return (
    <Field label={label} hint={hint} htmlFor={`delivery-stop-${name}`}>
      <Input id={`delivery-stop-${name}`} name={name} type="number" min={min} max={max} step={step} defaultValue={value} />
    </Field>
  );
}

const D = SCHEDULING_DEFAULTS;

/**
 * One clear place for every delivery-stop rule. The words say exactly what
 * happens, the current numbers are shown before the fields, and every value
 * that used to be fixed in code is editable here and enforced at send time.
 */
export async function DeliveryStopPanel({ cfg }: { cfg: SchedulingConfig }) {
  const g = await getBounceGuardState(new Date(), cfg).catch(() => null);
  return (
    <Card className="rounded-[22px] shadow-sm">
      <CardHeader>
        <CardTitle>إيقاف الإرسال التلقائي إذا ارتفعت الرسائل المرتدة أو الشكاوى</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm leading-relaxed text-muted-foreground">
          هذي القاعدة تحمي نطاق الإرسال: إذا صارت عناوين كثيرة ترتد أو تشتكي، نوقف الإرسال التلقائي مؤقتاً بدل ما نكمل ونضر سمعة النطاق.
          الإرسال اليدوي بقرارك ما توقفه هذي القاعدة.
        </p>

        {g ? (
          <div
            role="status"
            className={`rounded-[22px] border p-4 text-[13px] leading-relaxed sm:p-5 ${g.blocked ? "border-destructive/40 bg-destructive/[0.05]" : "border-emerald-500/30 bg-emerald-500/[0.04]"}`}
          >
            <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
              {g.blocked ? (
                <ShieldAlert className="size-5 text-destructive" aria-hidden />
              ) : (
                <ShieldCheck className="size-5 text-emerald-600" aria-hidden />
              )}
              {g.blocked ? "الإرسال التلقائي واقف الآن بسبب هذي القاعدة" : "القاعدة ما وقفت الإرسال الآن"}
              <span className="num rounded-full bg-muted px-2 py-0.5 text-[13px] font-extrabold">
                آخر {g.windowDays} أيام: {g.bounced} مرتدة من {g.sent} مرسلة ({g.bounceRatePct}%)
              </span>
              <span className="num rounded-full bg-muted px-2 py-0.5 text-[13px] font-extrabold">
                الشكاوى: {g.complained} من {g.sent} ({g.complaintRatePct}%)
              </span>
            </p>
            {g.blocked ? (
              <>
                <p className="mt-1.5">{g.reasonAr}</p>
                <p className="mt-1"><b>وش تسوي الآن؟</b> {g.nextStepAr}</p>
              </>
            ) : (
              <p className="mt-1.5 text-muted-foreground">
                {g.settingsAr}
                {g.sent < g.minSample
                  ? ` أرسلنا ${g.sent} رسالة في هذي المدة، والقاعدة ما تشتغل قبل ${g.minSample} رسالة عشان ما تحكم من عدد صغير.`
                  : " النسبة الحالية تحت الحد اللي اخترته."}
              </p>
            )}
            {(() => { const gauge = bounceGauge({ ratePct: g.bounceRatePct, thresholdPct: g.maxRatePct, sent: g.sent, minSample: g.minSample }); return (
              <div className="mt-3" role="status" aria-label={`نسبة الارتداد ${g.bounceRatePct}% من حد الإيقاف ${g.maxRatePct}%`}>
                <div className="flex items-center justify-between text-[13px] font-bold">
                  <span>الارتداد الحين {g.bounceRatePct}%</span>
                  <span className="text-muted-foreground">{gauge.level === "warming" ? `القاعدة تبدأ بعد ${g.minSample} رسالة` : gauge.level === "stopped" ? "تجاوزنا حد الإيقاف" : `باقي ${gauge.distancePct}% عن حد الإيقاف ${g.maxRatePct}%`}</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700 ${gauge.level === "stopped" ? "bg-destructive" : gauge.level === "near" ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${gauge.pctOfThreshold}%` }} />
                </div>
              </div>
            ); })()}
          </div>
        ) : (
          <div role="alert" className="rounded-[22px] border border-amber-500/40 bg-amber-500/[0.06] px-5 py-4 text-sm">
            تعذر جلب أرقام الرسائل المرتدة والشكاوى الآن. الإعدادات تحت تقدر تعدلها وتحفظها، وحدّث الصفحة لعرض الأرقام.
          </div>
        )}

        <form action={saveDeliveryStopSettingsAction} className="space-y-6">
          <section className="space-y-4">
            <div>
              <h3 className="text-sm font-extrabold">1. إذا ارتفعت الرسائل المرتدة</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                الرسالة المرتدة تعني إنها ما وصلت، غالباً لأن العنوان غير موجود أو صندوقه يرفض الاستقبال.
              </p>
            </div>
            <Toggle
              name="stopAutomatedOnHighBounce"
              label="أوقف الإرسال التلقائي إذا تجاوزت الرسائل المرتدة الحد"
              hint="شغال: نوقف حسب الاختيارات تحت. مقفل: ما نوقف الإرسال بسبب الارتداد مهما ارتفعت النسبة. الافتراضي: شغال."
              defaultChecked={cfg.stopAutomatedOnHighBounce}
            />
            <Field
              label="وش اللي نوقفه إذا تجاوزنا الحد؟"
              hint="اختر كل الرسائل التلقائية، أو الرسائل الأولى لعناوين جديدة فقط وخلي المتابعات للعناوين اللي وصلتها رسالة قبل تستمر."
              htmlFor="delivery-stop-bounceStopScope"
            >
              <Select id="delivery-stop-bounceStopScope" name="bounceStopScope" defaultValue={cfg.bounceStopScope}>
                <option value="all">كل الرسائل التلقائية</option>
                <option value="new_addresses_only">الرسائل الأولى لعناوين جديدة فقط، والمتابعات تستمر</option>
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Num
                name="bounceRateMaxPct"
                label="أعلى نسبة مرتدة مسموحة (%)"
                value={cfg.bounceRateMaxPct}
                max={100}
                step="0.1"
                hint={`مثال: ${D.bounceRateMaxPct}% تعني إذا ارتدت أكثر من ${D.bounceRateMaxPct} من كل 100 رسالة نوقف. عند ${D.bounceRateMaxPct}% بالضبط ما نوقف. الافتراضي ${D.bounceRateMaxPct}%.`}
              />
              <Num
                name="bounceRateWindowDays"
                label="نحسب النسبة من آخر كم يوم؟"
                value={cfg.bounceRateWindowDays}
                min={1}
                max={365}
                hint={`كل يوم تطلع الرسائل الأقدم من هذي المدة من الحساب. الافتراضي ${D.bounceRateWindowDays} أيام.`}
              />
              <Num
                name="bounceRateMinSent"
                label="ما نوقف قبل إرسال كم رسالة؟"
                value={cfg.bounceRateMinSent}
                min={1}
                max={100000}
                hint={`يمنع الإيقاف بسبب عدد صغير، مثل ارتداد رسالة من 10. الافتراضي ${D.bounceRateMinSent} رسالة.`}
              />
            </div>
          </section>

          <section className="space-y-4 border-t border-border/70 pt-5">
            <div>
              <h3 className="text-sm font-extrabold">2. إذا ارتفعت الشكاوى</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                الشكوى تعني إن المستلم علّم الرسالة كمزعجة. نحسبها من نفس المدة وبعد نفس أقل عدد رسائل اللي اخترته فوق.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Toggle
                name="stopAutomatedOnHighComplaints"
                label="أوقف كل الإرسال التلقائي إذا وصلت الشكاوى للحد"
                hint="مقفل: الشكاوى تظهر في الأرقام والتنبيهات بس، وما توقف الإرسال. الافتراضي: مقفل."
                defaultChecked={cfg.stopAutomatedOnHighComplaints}
              />
              <Num
                name="complaintRateMaxPct"
                label="نوقف إذا وصلت الشكاوى إلى (%)"
                value={cfg.complaintRateMaxPct}
                max={100}
                step="0.1"
                hint={`مثال: ${D.complaintRateMaxPct}% تعني 3 شكاوى من كل 1000 رسالة. الافتراضي ${D.complaintRateMaxPct}%.`}
              />
            </div>
          </section>

          <section className="space-y-4 border-t border-border/70 pt-5">
            <div>
              <h3 className="text-sm font-extrabold">3. إذا تكرر ارتداد عناوين عميل محتمل واحد</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                مثال: أرسلنا لعدة عناوين على نطاق عميل محتمل واحد وارتدت أغلبها. هنا نوقف الإرسال لهذا النطاق وحده، وباقي العملاء المحتملين يستمرون.
              </p>
            </div>
            <Toggle
              name="blockRepeatedBounceDomain"
              label="أوقف الإرسال لنطاق العميل المحتمل إذا تكرر ارتداد عناوينه"
              hint="مقفل: ما نوقف نطاقاً كاملاً بسبب تكرار الارتداد، لكن العنوان اللي ارتد بنفسه يبقى ممنوعاً. الافتراضي: شغال."
              defaultChecked={cfg.blockRepeatedBounceDomain}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <Num
                name="domainBounceMinCount"
                label="أوقف النطاق بعد كم رسالة مرتدة؟"
                value={cfg.domainBounceMinCount}
                min={1}
                max={1000}
                hint={`لازم يتحقق هذا العدد والنسبة اللي جنبه معاً. الافتراضي ${D.domainBounceMinCount}.`}
              />
              <Num
                name="domainBounceMinSharePct"
                label="وإذا كانت المرتدة كم بالمئة من رسائل النطاق؟ (%)"
                value={cfg.domainBounceMinSharePct}
                max={100}
                step="1"
                hint={`مثال: ${D.domainBounceMinSharePct}% تعني نصف الرسائل اللي أرسلناها لهذا النطاق أو أكثر ارتدت. الافتراضي ${D.domainBounceMinSharePct}%.`}
              />
              <Num
                name="domainBounceWindowDays"
                label="نحسب تكرار الارتداد من آخر كم يوم؟"
                value={cfg.domainBounceWindowDays}
                min={1}
                max={730}
                hint={`بعد هذي المدة تطلع الارتدادات القديمة من الحساب ويرجع النطاق من نفسه إذا ما تكررت. الافتراضي ${D.domainBounceWindowDays} يوم.`}
              />
            </div>
          </section>

          <Button type="submit">حفظ إعدادات إيقاف الإرسال</Button>
        </form>
      </CardContent>
    </Card>
  );
}
