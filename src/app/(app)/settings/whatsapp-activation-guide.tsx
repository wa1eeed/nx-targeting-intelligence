import { BadgeCheck, Ban, ClipboardList, KeyRound, MessageCircle, ShieldCheck, Smartphone, TestTube2, Webhook } from "lucide-react";

/**
 * Owner activation guide for Meta WhatsApp Cloud API (2026-12-29), rendered
 * inside the WhatsApp settings section itself. Documentation only: following
 * it subscribes to nothing, activates no number and sends nothing — the
 * provider stays disabled/manual until the owner flips it in the panel below
 * with his own NX Meta account details.
 */
export function WhatsAppActivationGuide({ enabled, mode, appUrl }: {
  enabled: boolean; mode: string; appUrl: string;
}) {
  const live = enabled && mode === "live";
  const steps: { icon: any; title: string; body: React.ReactNode }[] = [
    {
      icon: ShieldCheck, title: "1) حساب Meta Business باسم NX",
      body: <>من <span dir="ltr" className="font-mono">business.facebook.com</span> أنشئ/افتح حساب أعمال NX وأكمل بيانات المنشأة. توثيق الأعمال (Business Verification) بالسجل التجاري يرفع حدود الإرسال ويفتح اسم العرض — بدونه تبدأ بحدود صغيرة وقد تُقيَّد القوالب التسويقية.</>,
    },
    {
      icon: MessageCircle, title: "2) حساب واتساب أعمال (WABA) ورقم مخصص",
      body: <>داخل حساب الأعمال أنشئ WhatsApp Business Account وأضف رقماً مخصصاً لـ NX. الرقم لازم ما يكون مسجلاً في تطبيق واتساب العادي/الأعمال على جوال — إن كان مسجلاً احذف حسابه من التطبيق أولاً، وبعدها يصير الرقم للإرسال عبر المنصة فقط. أكّد الرقم برمز SMS/مكالمة واعتمد اسم العرض (Display Name) مطابقاً لاسم NX.</>,
    },
    {
      icon: KeyRound, title: "3) تطبيق Meta وتوكن دائم",
      body: <>من <span dir="ltr" className="font-mono">developers.facebook.com</span> أنشئ تطبيقاً نوعه Business، أضف منتج WhatsApp واربطه بالـ WABA. للإنتاج لا تستخدم توكن الاختبار المؤقت: أنشئ System User في حساب الأعمال، امنحه صلاحيات <span dir="ltr" className="font-mono">whatsapp_business_messaging</span> و<span dir="ltr" className="font-mono">whatsapp_business_management</span> على الـ WABA، وولّد توكناً دائماً. التوكنات تُدخل في اللوحة تحت وتُحفظ مقنّعة — لا تلصقها في محادثة.</>,
    },
    {
      icon: ClipboardList, title: "4) انسخ المعرفات للوحة تحت",
      body: <>من صفحة WhatsApp في التطبيق خذ <b>Phone Number ID</b> و<b>WhatsApp Business Account ID</b> وحطهما مع رقم العرض والتوكن في حقول اللوحة تحت، ثم «اختبر الاتصال». الاختبار يتحقق من البيانات فقط وما يرسل أي رسالة.</>,
    },
    {
      icon: BadgeCheck, title: "5) قوالب معتمدة: تسويق وخدمة",
      body: <>خارج نافذة 24 ساعة من آخر رد للعميل، الإرسال بقالب معتمد من Meta فقط. أنشئ قالبين على الأقل واعتمدهما قبل أي تفعيل: <b>تسويقي (Marketing)</b> لبدء محادثة جديدة بعرض واضح وزر إيقاف، و<b>خدمة/منفعة (Utility)</b> لمتابعة طلب أو موعد طلبه العميل. اكتب القالب بالعربية بصوت NX، بلا وعود مضللة، وانتظر حالة «معتمد» — القالب المرفوض/الموقوف ما يرسل. زامن القوالب من اللوحة تحت لتظهر حالتها هنا.</>,
    },
    {
      icon: Smartphone, title: "6) موافقة العميل (Opt-in) قبل أي رسالة",
      body: <>لا ترسل واتساب تسويقياً لأحد بلا موافقة صريحة موثقة بالمصدر والتاريخ (نموذج، رد منه، طلب مكالمة). سجّل الموافقة في قسم Opt-in تحت، وأي «أوقف/إلغاء» يوقف الإرسال فوراً ونهائياً لذلك الرقم. الرد على رسالة واردة داخل 24 ساعة رسالة خدمة، وبرّاها قالب فقط.</>,
    },
    {
      icon: Webhook, title: "7) Webhook لاستقبال الردود وحالات التسليم",
      body: <>في إعدادات WhatsApp بالتطبيق حط رابط الـ Callback: <code dir="ltr" className="break-all rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{appUrl}/api/webhooks/whatsapp</code> وVerify Token نفسه اللي تحطه في اللوحة تحت، واشترك في حقلي <span dir="ltr" className="font-mono">messages</span> و<span dir="ltr" className="font-mono">message_template_status_update</span>. بدون الـ Webhook ما توصل الردود ولا حالات التسليم/القراءة للمنصة.</>,
    },
    {
      icon: TestTube2, title: "8) اختبار آمن ثم تفعيل بقرارك",
      body: <>بالترتيب: (أ) اختبر الاتصال من اللوحة، (ب) الوضع التجريبي لمحاكاة بلا إرسال، (ج) رسالة قالب واحدة لرقمك الشخصي بعد تسجيل موافقته، وتأكد وصولها وظهور حالتها في سجل الرسائل تحت وردّك عليها يوصل للمنصة، (د) بعدها فقط بدّل الوضع إلى «حي» وفعّل المزود. حدود الإرسال اليومية تبدأ صغيرة وترتفع بتقييم جودة الرقم — الإرسال العشوائي يخفض الجودة ويعرّض الرقم للتقييد أو الحظر. رسوم Meta لكل محادثة/قالب حسب فئته وبلد المستلم، وبلا أي اشتراك وسيط من هنا.</>,
    },
  ];
  return (
    <div className="mb-5 space-y-3">
      <div role="status" className={`rounded-2xl border p-4 text-[13px] leading-relaxed ${live ? "border-emerald-500/40 bg-emerald-500/[0.06]" : "border-border bg-muted/30"}`}>
        <p className="flex flex-wrap items-center gap-2 font-extrabold">
          <Ban className="size-5" aria-hidden />
          {live
            ? "المزود مفعّل حياً بقرارك — الإرسال محروس بالموافقة والقالب المعتمد"
            : "المزود معطّل الآن — واتساب يدوي فقط (مهمة + نص جاهز + رابط wa.me)"}
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${live ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "bg-muted text-muted-foreground"}`}>
            {live ? "حي" : mode === "demo" ? "تجريبي — محاكاة بلا إرسال" : "يدوي / معطّل"}
          </span>
        </p>
        <p className="mt-1 text-muted-foreground">
          الخطوات تحت دليل تفعيل لك وحدك داخل قسم الإعدادات هذا. قراءتها وتنفيذها عند Meta ما يشتركك بشي ولا يفعّل رقماً ولا يرسل رسالة —
          التفعيل الفعلي خطوة أخيرة منفصلة في اللوحة تحت، ببيانات حساب NX وبقرارك.
        </p>
      </div>
      <details className="rounded-2xl border border-border bg-card px-4 py-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-extrabold text-primary [&::-webkit-details-marker]:hidden">
          <span>خطوات تفعيل Meta WhatsApp Cloud API بالترتيب (8 خطوات)</span>
          <span aria-hidden className="text-muted-foreground">▾</span>
        </summary>
        <ol className="space-y-3 pb-4 pt-1">
          {steps.map((s) => (
            <li key={s.title} className="flex items-start gap-2.5 text-[13px] leading-relaxed">
              <s.icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="font-extrabold">{s.title}</p>
                <p className="text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
