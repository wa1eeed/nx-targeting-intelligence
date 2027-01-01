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
    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-[18px] border border-border/70 bg-background px-3.5 py-2.5">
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
      <div className="rounded-[18px] border border-primary/25 bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-4 py-3 text-sm leading-relaxed">
        <b>متى تطلع الرسالة:</b> {SEND_TIME_EQUATION}
        <span className="mt-1 block text-[13px] text-muted-foreground">
          المنطقة الزمنية ثابتة: Asia/Riyadh (توقيت الرياض). كل قيمة هنا مفروضة فعلياً في المحرك، والحملة ترثها أو تخصصها من نموذج تعديل الحملة.
        </span>
        <span className="mt-2 block text-[13px] leading-relaxed text-muted-foreground">
          <b className="text-foreground">من يقرر إن الرسالة تطلع؟ اختيارك في الحملة نفسها، مو مفاتيح هذي الصفحة.</b> «أنا أعتمد كل رسالة» يعني كل رسالة تنتظرك. «الذكاء الاصطناعي يعتمد ويرسل» يعني يقدر يعتمد ويرسل بدون ما ينتظرك، والمتابعة والرسالة الأخيرة تطلعان من نفسها في موعدها. «بحث بس، بدون رسائل» يعني ما نكتب ولا نرسل. مفاتيح هذي الصفحة تضبط وقت الإرسال والحدود بس، وما تغير اختيار الحملة.
        </span>
      </div>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>وقت الإرسال وحدوده</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Toggle name="masterAutoSend" label="المفتاح الرئيسي للإرسال الآلي" defaultChecked={cfg.masterAutoSend}
              hint="شغال: الرسالة اللي صارت جاهزة تطلع من نفسها داخل وقت الإرسال والحدود. موقف: ما تطلع رسالة من نفسها، وتقدر ترسل بنفسك من الطابور. هذا المفتاح ما يغير اختيار الحملة؛ إذا اخترت «أنا أعتمد كل رسالة» تبقى كل رسالة تنتظرك. الافتراضي: شغال." />
            <Toggle name="autoSendApproved" label="إرسال الرسائل المعتمدة تلقائياً" defaultChecked={cfg.autoSendApproved}
              hint="المعتمدة تطلع بالتباعد والحدود بدون ضغطة إرسال ثانية. تبدأ من لحظة حفظك هنا — المعتمدة قبلها ما تطلع تلقائياً أبداً. الافتراضي: شغال." />
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">أيام الإرسال المسموحة</legend>
            <div className="flex flex-wrap gap-2">
              {SEND_DAY_LABELS.map((label, day) => (
                <label key={day} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[18px] border border-border/80 bg-background px-3.5 text-sm font-medium has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary">
                  <input type="checkbox" name="sendDays" value={day} defaultChecked={cfg.sendDays.includes(day)} className="size-4 accent-[hsl(var(--primary))]" />
                  {label}
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-[13px] text-muted-foreground">برا هالأيام ما تطلع رسالة، والمجدول ينتظر أول يوم مسموح. الافتراضي: الأحد–الخميس.</p>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="نبدأ الإرسال من" hint={`بتوقيت الرياض. الافتراضي ${D.windowStart}.`} htmlFor="sched-windowStart">
              <Input id="sched-windowStart" name="windowStart" type="time" defaultValue={cfg.windowStart} />
            </Field>
            <Field label="نوقف الإرسال عند" hint={`بعدها تنتظر الرسائل لبكرة. الافتراضي ${D.windowEnd}.`} htmlFor="sched-windowEnd">
              <Input id="sched-windowEnd" name="windowEnd" type="time" defaultValue={cfg.windowEnd} />
            </Field>
            <Num name="globalDailyLimit" label="أقصى رسائل استهداف باليوم من كل الحملات" value={cfg.globalDailyLimit} max={5000}
              hint="المجموع اليومي لكل الحملات مع بعض، مو لكل حملة. خلّه أقل من حصة الإرسال اليومية إذا تبغى تحجز الباقي لإشارات وتنبيهات المنصة على نفس الحساب. صفر = إيقاف إرسال الاستهداف كلياً ويبقى صفراً. الافتراضي 20." />
            <Num name="campaignDailyLimit" label="الحد اليومي الافتراضي لأي حملة" value={cfg.campaignDailyLimit} max={5000}
              hint="كل حملة ترثه إلا إذا خصصت حدها من صفحة الحملة. اللي يمشي فعلياً هو الأصغر بين حد الحملة ومجموع كل الحملات فوق. الافتراضي 20." />
            <Num name="hourlyLimit" label="الحد الساعي العام" value={cfg.hourlyLimit} max={1000}
              hint="أقصى رسائل بآخر ساعة من كل الحملات. صفر = بدون حد ساعي. الافتراضي 5." />
            <Num name="campaignHourlyLimit" label="الحد الساعي الافتراضي للحملة" value={cfg.campaignHourlyLimit} max={1000}
              hint="صفر = بدون حد ساعي للحملة. الافتراضي 5." />
            <Num name="spacingMinutes" label="التباعد بين الإرسالات الآلية (دقائق)" value={cfg.spacingMinutes} max={1440}
              hint="ما تطلع رسالتين آليتين ورا بعض قبل هالمدة. الإرسال اليدوي ما يتأثر. الافتراضي 3." />
            <Num name="cooldownHours" label="الانتظار قبل رسالة ثانية لنفس العميل المحتمل (ساعات)" value={cfg.cooldownHours} max={1440}
              hint="بين أي رسالتين لنفس العميل المحتمل. صفر يعني بدون انتظار. الافتراضي 48." />
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>المتابعة، وإيقاف الحملة وتشغيلها</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Num name="maxMessagesPerClient" label="أقصى رسائل للعميل الواحد" value={cfg.maxMessagesPerClient} max={100}
              hint="بعدها يوقف المسار لهالعميل. صفر = بدون حد. الافتراضي 4." />
            <Num name="maxJourneyDays" label="أطول مدة للمتابعة (أيام)" value={cfg.maxJourneyDays} max={3650}
              hint="من أول رسالة. بعدها ما نرسل متابعات جديدة. صفر = بدون حد. الافتراضي 90." />
            <Num name="overdueReviewDays" label="تأخر يحتاج مراجعتك (أيام)" value={cfg.overdueReviewDays} min={1} max={365}
              hint="عند الاستئناف: المتأخرة أكثر من هالمدة تنحجز لمراجعة بشرية وما تطلع لحالها. الافتراضي 7." />
            <Num name="retryMax" label="إذا فشل الإرسال، كم مرة نعيد" value={cfg.retryMax} max={10}
              hint="نعيد المحاولة هالعدد من المرات، وبعدها يوقف وينتظرك. الافتراضي 3." />
            <Num name="retryBackoffMinutes" label="انتظار أول إعادة محاولة (دقائق)" value={cfg.retryBackoffMinutes} min={1} max={1440}
              hint="ويتضاعف كل محاولة. الافتراضي 15." />
          </div>
          <ul className="space-y-1.5 rounded-[18px] bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
            <li><b className="text-foreground">إذا وقفت الحملة:</b> الرسائل اللي تنتظر موعدها تبقى مكانها وما تطلع، لكن فتح الرسائل القديمة ونقرها وردودها يبقى ينسجل.</li>
            <li><b className="text-foreground">إذا شغلتها من جديد:</b> الرسائل المنتظرة تاخذ مواعيد جديدة من لحظة التشغيل، وحدة ورا الثانية داخل وقت الإرسال والحدود. قبل ما تأكد، تشوف وش بيصير.</li>
            <li><b className="text-foreground">مهلة كل خطوة</b> (بعد الفتح/النقر/أيام بدون رد) تضبطها في محرر مسار الحملة، وإذا اخترت «الذكاء الاصطناعي يعتمد ويرسل» وما رد العميل، الرسالة الأخيرة تطلع من نفسها في موعدها.</li>
            <li><b className="text-foreground">رسالة ما انكتبت للحين:</b> ما تقدر تعتمدها ولا ترسلها لين تنكتب فعلاً.</li>
          </ul>
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>إذا رد العميل أو ارتدت الرسالة</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-1.5 rounded-[18px] bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
            <li><b className="text-foreground">إذا رد العميل بنفسه:</b> توقف المتابعة التلقائية عنه على طول.</li>
            <li><b className="text-foreground">إذا طلب العميل نوقف مراسلته:</b> يظهر لك للمراجعة، وما ينمنع بريده من نفسه.</li>
            <li><b className="text-foreground">إذا ارتد البريد أو اشتكى العميل أو ألغى الاشتراك:</b> ما نرسل لهذا العنوان مرة ثانية، وتوقف المتابعة عنه.</li>
          </ul>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="إذا كان الرد تلقائي (خارج المكتب)" hint="الرد الآلي ما يوقف المسار أبداً؛ اختر يكمل بمواعيده أو تتأجل خطواته." htmlFor="sched-autoReplyBehavior">
              <Select id="sched-autoReplyBehavior" name="autoReplyBehavior" defaultValue={cfg.autoReplyBehavior}>
                <option value="continue">يكمل بمواعيده (الافتراضي)</option>
                <option value="defer">تتأجل الخطوات المجدولة</option>
              </Select>
            </Field>
            <Num name="autoReplyDeferDays" label="كم يوم نأجل المتابعة" value={cfg.autoReplyDeferDays} min={1} max={90}
              hint="يستخدم بس إذا اخترت التأجيل فوق. الافتراضي 3." />
          </div>
          <p className="rounded-[18px] bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
            إعدادات <b className="text-foreground">إيقاف الإرسال التلقائي إذا ارتفعت الرسائل المرتدة أو الشكاوى</b> موجودة في قسم{" "}
            <a href="#deliverability" className="font-bold text-primary hover:underline">سلامة الإرسال</a>،
            مع الأرقام الحالية وشرح كل اختيار. ما فيه إعداد ثانٍ لها هنا عشان ما تتعارض القواعد.
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader><CardTitle>إرسال دفعة وحدة</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Num name="bulkBatchSize" label="أكثر عدد في الدفعة" value={cfg.bulkBatchSize} min={1} max={500}
              hint="أقصى رسائل بضغطة جماعية وحدة، والحدود اليومية/الساعية فوقها. الافتراضي 20." />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Toggle name="bulkApprovedOnly" label="الدفعة للرسائل المعتمدة بس" defaultChecked={cfg.bulkApprovedOnly}
              hint="شغال: الدفعة تاخذ الرسائل المعتمدة بس، وما تعتمد شي عنك. موقف: إذا عاينت الدفعة وضغطت إرسال، ضغطتك تعني إنك اعتمدت الرسائل اللي فيها. ما يصير اعتماد بدون ضغطتك. الافتراضي: شغال." />
            <Toggle name="bulkOnePerCompany" label="رسالة وحدة لكل عميل محتمل بالدفعة" defaultChecked={cfg.bulkOnePerCompany}
              hint="يمنع رسالتين لنفس العميل المحتمل بنفس الدفعة. الافتراضي: شغال." />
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
