import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { saveSchedulingAction } from "@/lib/actions/settings";
import {
  SEND_DAY_LABELS, SEND_TIME_EQUATION, SCHEDULING_DEFAULTS, type SchedulingConfig,
} from "@/lib/services/scheduling";

function Toggle({
  name, label, hint, defaultChecked,
}: { name: string; label: string; hint: string; defaultChecked: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-background px-3.5 py-2.5">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 size-4 shrink-0 accent-[hsl(var(--primary))]" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs leading-relaxed text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}

function Num({
  name, label, hint, value, min = 0, max, step,
}: { name: string; label: string; hint: string; value: number; min?: number; max?: number; step?: string }) {
  return (
    <Field label={label} hint={hint} htmlFor={`sched-${name}`}>
      <Input id={`sched-${name}`} name={name} type="number" min={min} max={max} step={step} defaultValue={value} />
    </Field>
  );
}

const D = SCHEDULING_DEFAULTS;

/** Global scheduling defaults (Wave 2). Campaigns inherit these unless they
 *  override a value in their own form («يرث العام / مخصص»). Every field here
 *  is enforced by the engine; fixed behaviours are labelled «ثابت». */
export function SchedulingForm({ cfg }: { cfg: SchedulingConfig }) {
  return (
    <form action={saveSchedulingAction} className="space-y-5">
      <div className="rounded-xl border border-primary/25 bg-primary/[0.04] px-4 py-3 text-sm leading-relaxed">
        <b>معادلة موعد الإرسال:</b> {SEND_TIME_EQUATION}
        <span className="mt-1 block text-xs text-muted-foreground">
          المنطقة الزمنية ثابتة: Asia/Riyadh (توقيت الرياض). كل قيمة هنا مفروضة فعلياً في المحرك، والحملة ترثها أو تخصصها من نموذج تعديل الحملة.
        </span>
        <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
          <b className="text-foreground">أساس الاعتماد هو وضع الحملة، لا إعدادات هذه الصفحة:</b> «اعتمادك قبل الإرسال» يعني كل مسودة تنتظر اعتمادك أنت، و«إرسال آلي مقيّد» يعني خطوات المتابعة الآلية والختامية ترسل وحدها عند استحقاقها ويقدر Claude يعتمد عبر MCP، و«بحث فقط» لا مسودات ولا إرسال. مفاتيح هذه الصفحة تضبط متى تطلع الرسالة المؤهلة وحدودها، ولا تغيّر من يعتمدها.
        </span>
      </div>

      <Card>
        <CardHeader><CardTitle>التشغيل الآلي والجدولة العامة</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Toggle name="masterAutoSend" label="المفتاح الرئيسي للإرسال الآلي" defaultChecked={cfg.masterAutoSend}
              hint="شغال = ما صار مؤهلاً للإرسال حسب وضع حملته يطلع تلقائياً داخل النافذة والحدود: المعتمدة منك، وخطوات المسار الآلية في حملات الإرسال الآلي المقيّد فقط. موقف = ما يطلع شي تلقائي، والإرسال اليدوي من الطابور شغال. لا يحوّل حملة اعتماد يدوي إلى آلية. الافتراضي: شغال." />
            <Toggle name="autoSendApproved" label="إرسال الرسائل المعتمدة تلقائياً" defaultChecked={cfg.autoSendApproved}
              hint="المعتمدة تطلع بالتباعد والحدود بدون ضغطة إرسال ثانية. تبدأ من لحظة حفظك هنا — المعتمدة قبلها ما تطلع تلقائياً أبداً. الافتراضي: شغال." />
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">أيام الإرسال المسموحة</legend>
            <div className="flex flex-wrap gap-2">
              {SEND_DAY_LABELS.map((label, day) => (
                <label key={day} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border/80 bg-background px-3.5 text-sm font-medium has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary">
                  <input type="checkbox" name="sendDays" value={day} defaultChecked={cfg.sendDays.includes(day)} className="size-4 accent-[hsl(var(--primary))]" />
                  {label}
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">برا هالأيام ما تطلع رسالة، والمجدول ينتظر أول يوم مسموح. الافتراضي: الأحد–الخميس.</p>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="بداية نافذة الإرسال" hint={`بتوقيت الرياض. الافتراضي ${D.windowStart}.`} htmlFor="sched-windowStart">
              <Input id="sched-windowStart" name="windowStart" type="time" defaultValue={cfg.windowStart} />
            </Field>
            <Field label="نهاية نافذة الإرسال" hint={`بعدها تنتظر الرسائل لبكرة. الافتراضي ${D.windowEnd}.`} htmlFor="sched-windowEnd">
              <Input id="sched-windowEnd" name="windowEnd" type="time" defaultValue={cfg.windowEnd} />
            </Field>
            <Num name="globalDailyLimit" label="الحد اليومي العام" value={cfg.globalDailyLimit} max={5000}
              hint="أقصى رسائل تطلع باليوم من كل الحملات. صفر = إيقاف الإرسال كلياً ويبقى صفراً. الافتراضي 20." />
            <Num name="campaignDailyLimit" label="الحد اليومي الافتراضي للحملة" value={cfg.campaignDailyLimit} max={5000}
              hint="كل حملة ترثه إلا إذا خصصته. الافتراضي 20." />
            <Num name="hourlyLimit" label="الحد الساعي العام" value={cfg.hourlyLimit} max={1000}
              hint="أقصى رسائل بآخر ساعة من كل الحملات. صفر = بدون حد ساعي. الافتراضي 5." />
            <Num name="campaignHourlyLimit" label="الحد الساعي الافتراضي للحملة" value={cfg.campaignHourlyLimit} max={1000}
              hint="صفر = بدون حد ساعي للحملة. الافتراضي 5." />
            <Num name="spacingMinutes" label="التباعد بين الإرسالات الآلية (دقائق)" value={cfg.spacingMinutes} max={1440}
              hint="ما تطلع رسالتين آليتين ورا بعض قبل هالمدة. الإرسال اليدوي ما يتأثر. الافتراضي 3." />
            <Num name="cooldownHours" label="فترة التهدئة لنفس الشركة (ساعات)" value={cfg.cooldownHours} max={1440}
              hint="بين أي رسالتين لنفس الشركة/الفرصة/العنوان. صفر = بدون تهدئة. الافتراضي 48." />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>المسار الآلي: الخطوات والإيقاف والاستئناف</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Num name="maxMessagesPerClient" label="أقصى رسائل للعميل الواحد" value={cfg.maxMessagesPerClient} max={100}
              hint="بعدها يوقف المسار لهالعميل. صفر = بدون حد. الافتراضي 4." />
            <Num name="maxJourneyDays" label="أقصى عمر للمسار (أيام)" value={cfg.maxJourneyDays} max={3650}
              hint="من أول رسالة؛ بعدها ما تطلع خطوات جديدة. صفر = بدون حد. الافتراضي 90." />
            <Num name="overdueReviewDays" label="تأخر يحتاج مراجعتك (أيام)" value={cfg.overdueReviewDays} min={1} max={365}
              hint="عند الاستئناف: المتأخرة أكثر من هالمدة تنحجز لمراجعة بشرية وما تطلع لحالها. الافتراضي 7." />
            <Num name="retryMax" label="إعادة محاولة الفشل المؤقت" value={cfg.retryMax} max={10}
              hint="فشل المزود المؤقت يعاد تلقائياً هالعدد من المرات، بعدها ينتظر قرارك. الافتراضي 3." />
            <Num name="retryBackoffMinutes" label="انتظار أول إعادة محاولة (دقائق)" value={cfg.retryBackoffMinutes} min={1} max={1440}
              hint="ويتضاعف كل محاولة. الافتراضي 15." />
          </div>
          <ul className="space-y-1.5 rounded-xl bg-muted/40 px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
            <li><b className="text-foreground">إيقاف الحملة = حجز مو إلغاء (ثابت):</b> المجدول يبقى مكانه، وتتبع الفتح والنقر والردود شغال.</li>
            <li><b className="text-foreground">الاستئناف (ثابت):</b> إعادة جدولة من لحظة الاستئناف، بالترتيب، داخل النافذة والحدود والتباعد — ما فيه دفعة وحدة. وتشوف معاينة قبل ما تأكد الاستئناف من صفحة الحملة.</li>
            <li><b className="text-foreground">مهلة كل خطوة</b> (بعد الفتح/النقر/أيام بدون رد) تضبطها في محرر مسار الحملة، وخطوة الإغلاق في حملة الإرسال الآلي المقيد ترسل آلياً عند استحقاقها إن لم يرد العميل.</li>
            <li><b className="text-foreground">قالب غير مولّد (ثابت):</b> ما يعتمد ولا يرسل، حتى بعد الاستئناف.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>الردود والحماية</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-1.5 rounded-xl bg-muted/40 px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
            <li><b className="text-foreground">رد بشري (ثابت):</b> يوقف المسار فوراً وتنحجز المسودات المعلقة لهالعميل.</li>
            <li><b className="text-foreground">طلب إيقاف بالنص (ثابت):</b> يروح لمراجعتك — ما ينحظر العنوان تلقائياً من نص الرد.</li>
            <li><b className="text-foreground">ارتداد / شكوى / إلغاء اشتراك (ثابت):</b> منع دائم للعنوان + إيقاف المسار + حجز المعلقات.</li>
          </ul>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="الرد الآلي (خارج المكتب)" hint="الرد الآلي ما يوقف المسار أبداً؛ اختر يكمل بمواعيده أو تتأجل خطواته." htmlFor="sched-autoReplyBehavior">
              <Select id="sched-autoReplyBehavior" name="autoReplyBehavior" defaultValue={cfg.autoReplyBehavior}>
                <option value="continue">يكمل بمواعيده (الافتراضي)</option>
                <option value="defer">تتأجل الخطوات المجدولة</option>
              </Select>
            </Field>
            <Num name="autoReplyDeferDays" label="تأجيل الرد الآلي (أيام)" value={cfg.autoReplyDeferDays} min={1} max={90}
              hint="يستخدم بس إذا اخترت التأجيل فوق. الافتراضي 3." />
            <Num name="bounceStopPct" label="عتبة إيقاف الارتداد %" value={cfg.bounceStopPct} max={100} step="0.1"
              hint="تستخدم بس مع الإيقاف الصحي تحت. الافتراضي 5%." />
            <Num name="complaintStopPct" label="عتبة إيقاف الشكاوى %" value={cfg.complaintStopPct} max={100} step="0.1"
              hint="تستخدم بس مع الإيقاف الصحي تحت. الافتراضي 0.3%." />
            <Num name="healthMinSample" label="أقل عينة للإيقاف الصحي" value={cfg.healthMinSample} min={1}
              hint="ما يشتغل الإيقاف قبل هالعدد من الرسائل المرسلة. الافتراضي 20." />
          </div>
          <Toggle name="healthAutoStop" label="إيقاف صحي آلي عند تجاوز العتبات" defaultChecked={cfg.healthAutoStop}
            hint="إذا بلغ الارتداد أو الشكاوى العتبة يوقف الإرسال كله لين تراجع. الافتراضي: موقف — فعّله بنفسك متى ما وثقت بالأرقام." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>الإرسال الجماعي</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Num name="bulkBatchSize" label="حجم الدفعة الوحدة" value={cfg.bulkBatchSize} min={1} max={500}
              hint="أقصى رسائل بضغطة جماعية وحدة، والحدود اليومية/الساعية فوقها. الافتراضي 20." />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Toggle name="bulkApprovedOnly" label="الدفعة للمعتمدة فقط" defaultChecked={cfg.bulkApprovedOnly}
              hint="شغال = الجماعي ما يعتمد مسودات عنك؛ المعتمدة بس تدخل الدفعة. موقف = ضغطتك على إرسال الدفعة بعد المعاينة هي فعل الاعتماد نفسه للمسودات المولّدة الداخلة فيها، أياً كان وضع الحملة، ولا يعتمد شيئاً وحده دون ضغطتك. الافتراضي: شغال." />
            <Toggle name="bulkOnePerCompany" label="رسالة وحدة لكل شركة بالدفعة" defaultChecked={cfg.bulkOnePerCompany}
              hint="يمنع رسالتين لنفس الشركة بنفس الدفعة. الافتراضي: شغال." />
          </div>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            قبل أي دفعة تشوف معاينة بالأسماء: مين داخل ومين مستبعد وليش (ثابت). وبعدها تطلع بالتباعد والحدود، مو دفعة وحدة بنفس اللحظة.
          </p>
        </CardContent>
      </Card>

      <Button type="submit">حفظ إعدادات الجدولة</Button>
    </form>
  );
}
