# iSales — جولة الخبراء العميقة (2026-12-24)

طلب المالك: «رجائي الخاص انك تبدع و تعمل بدور كل خبير بدقه متناهيه .. بخصوص التصميم انت عارف انه عندنا مصادر جيده ممكن نستفيد منها اهم شي لا تدمر المنصه يا ويلك»

- **الآلية:** طلب خدمة مسجل في NX Engineering Core (pipeline `3904917d-ba6c-4096-a05d-b7a6011d9eff` + مهام يدوية لبقية الخبراء)، 16 خبيراً كلٌّ بتخصصه. **الأمن السيبراني مؤجل بقرار المالك — لم تُنشأ له مهمة.** الخبراء أدوار ينفذها منفذ MCP واحد بمنهجية كل تخصص، لا نماذج مستقلة.
- **حارس عدم التدمير:** فرع منفصل، إصلاحات صغيرة آمنة فقط على سطح pilot واحد (طابور الرسائل)، كل ما هو هيكلي/بصري عام مقترح لحكم المالك البصري قبل التعميم. لا تغيير بيانات إنتاج، لا إرسال بريد، لا حذف مزايا.
- **تصحيح حالة:** أثناء التدقيق المتوازي كانت الشجرة المحلية على كوميت قبل PR #1/#2، فظهر ادعاء «حقول contentGenerated غير موجودة» في مسودة الهندسة. التحقق على main الحالي: الحقلان موجودان (`prisma/schema.prisma:475,478`) والترحيل `20261224160000_campaign_gates` موجود، واختبارات البوابات موجودة وخضراء 5/5. ذلك الادعاء ملغي ولا يبنى عليه.

## ما أُصلح الآن (pilot طابور الرسائل، هذا الـPR)
1. رقم طابور واحد موثوق: شارة التنقل والتبويب ولوحة القيادة كلها Draft+Approved (كان 77/78/عدّاد صفحة).
2. شريط خطوة تالية فوق الطابور: بانتظار الإرسال / منها بانتظار توليد المحتوى / مولّدة تنتظر قرارك.
3. شارة لكل رسالة: «بانتظار توليد المحتوى» أو «جاهزة للإرسال» أو سبب الحجب.
4. فلاتر الطابور بمعيار المالك: حقول 44px، label فوق كل حقل، حدود ناعمة، خلفية فاتحة، حلقة تركيز NX-blue، سهم select RTL، أهداف حالة 44px.

## ما ينتظر حكم المالك (لا يُنفذ صامتاً)
- الوضع الافتراضي الداكن + تدرج navy→teal مقابل معيار «أسطح فاتحة، NX blue accent».
- pilot مسارات القرار الكامل في الطابور (جاهزة لقرارك / بانتظار التوليد / أُرسلت وتُتابَع) ومصادر التصميم المقترحة له (AffectUI free-MIT vendoring مع LICENSE، لا تقليد CSS).
- قرار BYO-Claude مقابل hosted قبل أي بناء SaaS/white-label.
- إرسال متابعات الرحلة فعلياً أثناء إيقاف الحملة (التتبع والجدولة مستمران؛ الإرسال نفسه كان متوقفاً في الكود القديم).

---



# القسم الأول — التصميم وتجربة الاستخدام

# iSales — تدقيق عميق: التصميم وتجربة الاستخدام (Design / UX)

- **النطاق:** `~/workspace/nx-targeting-intelligence` (Next.js + Prisma، live: isales.nx.sa). تدقيق قراءة فقط — لم يُعدَّل أي كود منصّة.
- **الأدوار المنفَّذة:** enterprise-ux · ui-ux-designer · motion-designer · design-system-engineer · design-reviewer · creative-director · frontend-engineer. (الأمن السيبراني مؤجَّل — خارج النطاق.)
- **الأساس المرجعي:** معيار المالك للحقول (ارتفاع موحّد 44px، label فوق كل حقل بما فيه الإضافة السريعة، حدود ناعمة رفيعة، زوايا متوسطة، خلفية فاتحة، حلقة تركيز NX-blue + تلوين الـlabel، placeholder خفيف، سهم select صحيح RTL، خطأ لطيف؛ أسطح فاتحة وNX blue accent فقط) + بوابة D67 في Core (WCAG AA ‏≥4.5:1 نص عادي، ≥3:1 كبير/UI، RTL عند 390px وdesktop، صفر `!important`).
- **مصادر التصميم:** قُرئ `/tmp/nxcore-diag/registry/design-sources.json` (88 مصدراً) و`/tmp/nxcore-diag/standards/design-system.md` (قسم Intelligent Design Resource Selection + D67). جدول الاختيار في §9.
- **تنبيه حالة الشجرة (مهم):** عند بدء التدقيق كان HEAD = `b95a323`. أثناء التدقيق ظهرت تعديلات **غير ملتزمة (uncommitted)** من عمل متوازٍ على ملفين فقط: `src/app/(app)/messages/page.tsx` و`src/app/(app)/messages/queue-filters.tsx` (إصلاح عدّادات الطابور + labels/44px للفلاتر). هذا التقرير يوثّق **حالة HEAD/live كما رآها المالك (badge 77 مقابل queue 78 مقابل عدّاد التبويب)** كأساس، ثم يراجع التعديل غير الملتزم منفصلاً في §4.3 — لا يُحتسب «منجزاً» حتى يُدمج ويُنشر ويتحقق منه المالك بصرياً.

## 0. الخلاصة التنفيذية

المنصّة ليست «قبيحة» — فيها نظام بصري متماسك فعلاً (Tajawal، توكنز HSL دلالية، بطاقات `card-elev`، حالات فارغة مصممة، skeleton، focus ring عام). المشكلة ليست الذوق؛ المشكلة **ثلاثة انحرافات قابلة للقياس** عن معايير المالك نفسه:

1. **الحقول والأزرار أصغر من المعيار بنيوياً:** المكوّن الأساسي نفسه `h-9` (36px) للحقول والأزرار، و`h-8` (32px) للصغير — أي أن كل شاشة ترث المخالفة من المصدر، لا من الاستعمال. (§5)
2. **الوضع الافتراضي داكن** (`defaultTheme="dark"`) بينما معيار المالك «أسطح فاتحة، NX blue accent فقط» — والهوية الحالية navy→teal gradient متكرر في كل PageHeader وبطاقة إحصاء وhero، أي أبعد من «accent». هذا قرار مالك، لا إصلاح صامت. (§7)
3. **الطابور لا يجيب عن سؤال «ما الخطوة التالية؟» برقم واحد موثوق:** ثلاثة عدّادات بثلاثة تعريفات مختلفة لشيء يبدو واحداً، ومسودات غير مولّدة المحتوى تختلط بالجاهزة، وزر «اعتماد» يظهر قبل وجود محتوى أصلاً. هذا هو الاحتكاك اليومي الأعلى كلفة لأنه قلب الرحلة. (§4)

في المقابل نقاط قوة يجب عدم كسرها: RTL أصيل (`lang="ar" dir="rtl"` في `src/app/layout.tsx:26`)، `dir="ltr"`/`dir="auto"` مدروس للبريد والروابط ونصوص الرسائل، EmptyState موحّد (44 استعمالاً في 15 ملفاً)، `prefers-reduced-motion` موجود عالمياً، وتباين النص الأساسي ممتاز (15–16:1).

**أخطر 5 نتائج:** F-01 عدّادات متناقضة (critical) · F-02 اعتماد/إرسال قبل توليد المحتوى بلا تمييز بصري (critical) · F-03 ارتفاع الحقول 36px من المصدر (high) · F-04 شارات الحالة في الوضع الفاتح تحت AA (high) · F-05 غياب أي نظام خطأ حقول (`aria-invalid` = صفر في كل الكود) (high).

---

## 1. enterprise-ux — وضوح العمل والقرار

### F-01 · critical · ثلاثة أرقام لطابور واحد (77 / 78 / عدّاد صفحة)
- **الدليل (HEAD):** شارة التنقّل تعدّ `status: "Draft"` فقط — `src/lib/services/stats.ts:13`. تبويب الطابور يعرض `outbound.length` أي **طول الصفحة الحالية** (حدّها 40، `QUEUE_PAGE_SIZE` في `messages/page.tsx:63`) لا المجموع — `messages/page.tsx:107`. شريط الحملة يعرض أيضاً `outbound.length` — `messages/page.tsx:132`. بينما لوحة القيادة تعدّ `Draft + Approved` — `stats.ts:39` وتسمّيها بدقة «مسودات ومعتمدة» (`(app)/page.tsx` بطاقة الإحصاء) و«مسودّة بانتظار الاعتماد والإرسال» في بطاقة الانتباه.
- **التفسير الكامل لملاحظة المالك:** 77 = مسودات Draft فقط (الشارة)؛ 78 = Draft+Approved (الطابور/اللوحة)؛ والتبويب يعرض ≤40 لأنه عدّاد صفحة. الرقم «الصحيح» وظيفياً هو 78 (كل ما ينتظر قرار المالك)، لكن لا شيء في الواجهة يشرح الفرق، فيبدو النظام كاذباً.
- **نفس المرض في مكانين آخرين:** شارة الوارد تعدّ آخر 7 أيام فقط (`stats.ts:17`) بينما بطاقة «الردود الواردة» في الطابور تعدّ كل الوارد (`messages/page.tsx:73`) ولوحة القيادة تعدّ الكل أيضاً؛ وشارة المتابعات تعدّ فرصاً مستحقة (`stats.ts:14-16`) بينما صفحة المتابعات تعرض ثلاث مجموعات مختلفة (خطوات مسار، باردة، مجدولة). كل رقم بلا تعريف معروض = شكّ جديد.
- **التوصية:** قاموس عدّادات واحد موثّق في الكود (`queuePending = Draft+Approved`، `inboxNew7d`، …) وكل سطح يعرض **نفس التعريف بنفس التسمية**، أو يسمّي اختلافه صراحة («جديد آخر 7 أيام»). لا عدّاد صفحة في أي تبويب أبداً.

### F-02 · critical · «الخطوة التالية» غير مقروءة في بطاقة الرسالة
- **الدليل:** بطاقة الطابور (`messages/page.tsx:230-304`) تعرض: شركة، موضوع، بريد، شارة حالة، معاينة، زر إجراء واحد (اعتماد للمسودة / إرسال للمعتمدة — `message-actions.tsx:24,37`)، خط أنابيب تسليم، وسائط، مرفقات، أحداث، و`<details>` تحليل. لكن لا شيء يميّز **مسودة بلا محتوى مولّد** عن مسودة جاهزة للاعتماد — وزر «اعتماد» يظهر للاثنتين. المالك يُطلب منه قرار على رسالة قد لا توجد بعد.
- **الفرز أيضاً ضد القرار:** الترتيب `createdAt desc` فقط (`messages/page.tsx:67`) — الأحدث أولاً، لا «الجاهز لقراري أولاً». مع 78 عنصراً و40 في الصفحة، الجاهز قد يكون في الصفحة الثانية خلف غير المولّد.
- **التوصية:** ممرّات قرار (lanes) لا قائمة زمنية: «جاهزة لقرارك» (مولّدة، Draft/Approved) · «بانتظار التوليد» (لا أزرار اعتماد/إرسال، فقط سبب وموعد) · «محجوبة» (سبب الحجب) · «أُرسلت وتُتابَع». هذا هو البايلوت المقترح في §10.

### F-06 · high · رحلة الحملة→الردّ مجزأة عبر 7 أسطح بلا خيط ناظم
- **الدليل:** حملة (`campaigns/[id]/page.tsx` — hero + 6 KPI + TabsLite أداء/رسائل/إعدادات) ← شركات (`targeting`) ← فرص (`opportunities`) ← مسودة داخل الفرصة (نص الترويسة نفسه يقول: «تُنشأ المسودّات وتُحرَّر من داخل كل فرصة» `messages/page.tsx:90`) ← اعتماد/إرسال (`messages`) ← متابعات (`followups` بثلاثة أقسام) ← ردّ (`inbox` منفصل، والطابور يربط إليه فقط `messages/page.tsx:326-340`).
- **ما يعمل:** صفحة الفرصة فيها بانر «الخطوة التالية» صريح بحالات (مسودة/جاهز بلا مسودة/لا بريد→واتساب) — `opportunities/[id]/page.tsx:240-300` تقريباً. هذا أفضل نمط في المنصّة ويجب تعميمه لا إعادة اختراعه.
- **ما ينكسر:** (أ) بانر الفرصة يرسل المالك إلى `/messages` العام لا إلى الرسالة نفسها («فتح المراسلات ←» بلا anchor/فلتر) فيضيع السياق وسط 78. (ب) تبويب «الرسائل» في الحملة عدّاده `metrics.sent` (المُرسلة فقط) بينما محتواه أوسع — عدّاد يصف جزءاً من المحتوى. (ج) لا يوجد في أي مكان «أين وصلت هذه الحملة في الرحلة» كخطوات (بحث→تأهيل→مسودات→اعتماد→إرسال→ردود) بأرقام قابلة للنقر؛ الـKPI الستة أرقام حالة لا تقدّم رحلة. (د) الردّ يقطع الخيط: من `inbox` الردّ موجود لكن العودة لسياق الفرصة/الحملة تعتمد على بطاقة فرصة جانبية لا على مسار واضح.
- **التوصية:** روابط عميقة دائماً (`/messages?campaignId=…&status=pending` موجود أصلاً كفلتر — استعمله)، وشريط رحلة واحد في رأس الحملة والفرصة بنفس مكوّن `EmailPipeline` المعمّم.

### F-07 · medium · لوحة القيادة: 9 بطاقات إحصاء + hero + انتباه + إيراد + تكليف سريع = منافسة على القرار الأول
- **الدليل:** `(app)/page.tsx`: hero pipeline، بطاقة «ما يحتاج انتباهك اليوم» (4 روابط)، شريط إيراد، شبكة 9 StatCard (قيمتها تتداخل مع بطاقة الانتباه: drafts/replies/followups تظهر مرتين)، تكليف سريع، اتجاه نشاط، فرص أولوية، عمليات أخيرة، جولات.
- **الحكم:** بطاقة الانتباه هي القرار الصحيح وهي مدفونة تحت hero تسويقي. الأرقام المكررة بتعريفات مختلفة (F-01) تظهر هنا أيضاً: «ردّ وارد بانتظار المعالجة» يربط إلى `/messages` لا `/inbox` — رابط خاطئ الوجهة لعنوانه.
- **التوصية:** الانتباه أولاً، hero يُختصر لشريط، حذف تكرار الإحصاءات أو جعلها «أرشيف أرقام» أسفل الطية.

### F-08 · medium · الإعدادات/MCP: صفحة واحدة طويلة تخلط «حالة» بـ«أسرار» بـ«معرفة»
- **الدليل:** `settings/page.tsx` (~400+ سطر): قائمة حالة، دليل كتابة رسائل، دليل تصميم هبوط، توقيع، Resend/DNS، ربط Claude MCP (`settings/page.tsx:328-352` — `CopyField` يعرض الرابط كاملاً بالرمز ظاهراً)، R2، إعادة ضبط بيانات.
- **ما يعمل:** شارة «جاهز/الرمز غير مُعد» وخطوات مرقّمة، وتنبيه «الرمز مضمّن في الرابط فعامله كسرّ».
- **ما ينقص UX:** الرابط السرّي ظاهر كاملاً افتراضياً (يُنسخ من الشاشة/لقطة) بلا إخفاء/إظهار؛ لا «آخر استعمال ناجح» يثبت أن الربط حيّ؛ أقسام المعرفة (أدلة) بنفس وزن أقسام التشغيل فلا يعرف المالك أين «المكسور الآن». (تفاصيل السرّية للأمن المؤجَّل؛ هنا فقط عرضها.)
- **التوصية:** إخفاء افتراضي مع زر إظهار، سطر حالة حيّ (آخر نداء MCP ناجح + وقته)، وفصل بصري: «التشغيل الآن» أعلى، «المعرفة والأدلة» أسفل بعنوانها.

## 2. ui-ux-designer — الشاشات والمكوّنات

### F-09 · high · كثافة نصية صغيرة منهكة: 266× `text-[11px]` و49× `text-[10px]`
- **الدليل:** عدّ فعلي في `src/**/*.tsx`: ‏`text-[11px]` ×266، `text-[10px]` ×49، `text-[12px]` ×21، مقابل `text-sm` ×234 و`text-xs` ×172. أي أن **أكثر من ثلث النصوص** تحت 12px، وكثير منها معلومات قرار (تواريخ، عدّادات، أسباب) لا زخرفة. شارات الحالة نفسها 11px (`badge.tsx` سطر الشارة)، عدّادات التبويبات 10px (`messages/page.tsx:120`)، شارة التنقّل 10px، شارة الجوال 9px (`bottom-nav.tsx:63`).
- **الحكم:** على شاشة مالك يعمل من الجوال واللابتوب طوال اليوم، 10–11px عربي بـTajawal يُقرأ بجهد ويُخطئ في الأرقام المتقاربة — وهو ما يضخّم أثر F-01.
- **التوصية:** أرضية 12px لأي نص يحمل معلومة، 11px للـmeta فقط، وحذف 9–10px نهائياً (العدّاد يكبر أو يختفي). لا إعادة تصميم — رفع أرضية.

### F-10 · medium · التبويبات ليست تبويبات (a11y + سلوك)
- **الدليل:** `TabsLite` (`src/components/ui/tabs-lite.tsx`) أزرار عادية بلا `role="tablist/tab"`, بلا `aria-selected`, بلا تنقّل أسهم، والحالة لا تنعكس في URL (تحديث الصفحة يعيدك للأول؛ لا رابط عميق لتبويب «الرسائل» في حملة). تبويبات الطابور روابط URL (جيد) لكن بلا `aria-current`. فلاتر الحالة أزرار بلا `aria-pressed`.
- **التوصية:** إما Radix Tabs (موجود أصلاً في الاعتماديات `@radix-ui/react-tabs` وغير مستعمل هنا) أو إضافة الأدوار والأسهم يدوياً؛ و`aria-current="page"`/`aria-pressed` حيث ينطبق.

### F-11 · medium · حالات فارغة جيدة التغطية، ضعيفة «الخطوة التالية» أحياناً
- **الدليل:** `EmptyState` موحّد ومصمم (`page-header.tsx:340-372`) و44 استعمالاً. لكن: طابور فارغ يقول «يعدّ Claude المسودات…» بلا زر فعل (`messages/page.tsx:309-313`)؛ «لا تحليل مرفق» يتكرر تحت كل بطاقة بلا تحليل (`messages/page.tsx:302`) فيحوّل غياباً طبيعياً إلى ضجيج ×40؛ أقسام المتابعات الفارغة تحتفل («أحسنت!») بلا رابط للخطوة التالية.
- **التوصية:** كل EmptyState بفعل واحد على الأقل أو يُختصر لسطر؛ وحذف سطر «لا تحليل» المتكرر (يظهر مرة في الترويسة أو لا يظهر).

### F-12 · medium · تحميل/خطأ: أساس سليم، فجوات موضعية
- **ما يعمل:** `loading.tsx` skeleton بشكل الصفحة، `error.tsx` عربي مع إعادة محاولة وdigest، toaster بـ`role="status"` وإغلاق (`toaster.tsx:44,54-61`)، أزرار إرسال تُظهر «جارٍ الإرسال...» وتُعطَّل.
- **الفجوات:** لا `aria-busy`/إعلان لقارئ الشاشة عند تغيّر الفلاتر (تنقّل URL صامت)؛ toast يختفي بعد 4.2s حتى للخطأ (`toaster.tsx:28`) — خطأ إرسال يجب أن يبقى حتى يُقرأ (ومبدأ Sonner في السجل نفسه: «Keep failures… in a persistent inbox»)؛ skeleton واحد عام لكل الصفحات لا يشبه الطابور/الحملة فتقفز التخطيطات؛ `confirm()` الأصلي للإرسال الجماعي (`bulk-send.tsx:95`) يكسر الهوية ولا يعرض قائمة بما سيُرسل — بينما يوجد `ConfirmAction` مصمم في المنصّة نفسها.
- **التوصية:** أخطاء toast ثابتة حتى الإغلاق، واستبدال `confirm()` بـ`ConfirmAction` مع ملخص (عدد، حملة، حدّ يومي متبقٍ).

## 3. motion-designer — الحركة

### F-13 · low (إيجابي مع ملاحظات) · reduced-motion موجود لكنه «مطرقة»
- **الدليل:** `@media (prefers-reduced-motion: reduce)` عالمي (`globals.css:226-228`) يصفّر كل مدد الحركة والانتقال والتمرير الناعم. هذا يغطي `animate-in` ‏(fade-up 0.5s، مستعمل 29 مرة)، `stagger`، shimmer الـskeleton، `card-hover` ‏(translateY(-3px))، نبض `pulse-ring`.
- **الملاحظات:** (أ) `!important` في القاعدة يخالف حرف D67 («zero `!important`») وإن كان لغرض وصول مشروع — يُوثَّق كاستثناء مقصود أو يُعاد بناؤه بتوكن مدة. (ب) الحركة تشغيلية زائدة في قوائم العمل: كل بطاقة طابور `animate-in` عند كل تحميل/فلترة (40 بطاقة تتحرك لقراءة قرار)، و`hover:scale-[1.005]` على شريط الإيراد، وأيقونات تنقّل تكبر عند hover. في أداة قرار يومية، الحركة يجب أن تعني «تغيّر حالة» لا «وصلت الصفحة». (ج) لا حركة انتقال بين حالات الرسالة (مسودة→معتمدة→مُرسلة تختفي/تظهر بلا استمرارية مكانية) — وهي الحركة الوحيدة ذات المعنى هنا غائبة.
- **التوصية:** إبقاء fade-up للصفحات التسويقية/الهبوط فقط، إزالته من بطاقات الطابور والقوائم، وإضافة انتقال حالة واحد هادئ عند الاعتماد/الإرسال (تمييز لوني يخبو + نقل البطاقة لممرّها) مع احترام reduced-motion.

## 4. الطابور بعمق (قلب المهمة)

### 4.1 تشريح الشاشة الحالية (HEAD)
ترويسة + رابط محادثات (مخفي على الجوال `hidden sm:inline-flex` — `messages/page.tsx:91`) ← تنبيه Resend إن غاب ← 3 تبويبات بعدّادات (F-01) ← شريط حملة إن فُلترت ← فلاتر (بحث/حملة/حالة) ← شبكة 2/3 قائمة + 1/3 (صحة إرسال + قائمة منع). على الجوال: الصحة والمنع **بعد** 40 بطاقة — أي عملياً غير موجودتين، ورابط المحادثات مختفٍ، فالردود لا تُكتشف إلا من التنقّل السفلي.

### 4.2 F-14 · high · عمود جانبي يسرق عرض القرار
صحة الإرسال وقائمة المنع معلومات مرجعية نادراً ما تغيّر قرار الاعتماد، لكنها تأخذ ثلث العرض دائماً فتضغط بطاقة الرسالة (الموضوع يُقتطع، الأزرار تتكدس عمودياً `messages/page.tsx:243-249`). قائمة المنع حتى 50 صفاً بلا بحث/طيّ. **التوصية:** شريط صحة مضغوط سطر واحد فوق القائمة (يُفتح عند الحاجة)، وقائمة منع مطوية/في تبويبها، والقائمة تأخذ العرض الكامل أو 3/4.

### 4.3 مراجعة التعديل غير الملتزم (عمل متوازٍ — لا يُحتسب منجزاً)
ما يفعله صواباً: عدّاد التبويب يصبح `pendingTotal` (Draft+Approved) بدل طول الصفحة؛ شريط الحملة `outboundTotal`؛ شرائح تلخيص (بانتظار الإرسال/بانتظار التوليد/مولّدة تنتظر قرارك)؛ شارة بطاقة (بانتظار توليد المحتوى/جاهزة للإرسال/محجوبة: سبب)؛ فلاتر بـlabel فوق وh-11.
ما يبقى/ينكسر فيه:
- **شارة التنقّل لم تُمسّ** — تبقى Draft فقط (`stats.ts:13`)، فيستمر 77 مقابل 78 على الشاشة نفسها. الإصلاح نصف الطريق.
- أيقونة البحث وزر المسح `top-1/2` كانا محسوبين على الحقل وحده؛ بعد إضافة label فوقه صارا في منتصف (label+حقل) أي أعلى من الحقل — انزياح بصري مؤكد بالحساب (نفس الملف، form بلا wrapper نسبي حول الحقل فقط). أيقونة الحملة عولجت بـ`bottom-3.5` لكن البحث لم يُعالج.
- الـlabel لا يتلوّن عند التركيز (لا `group-focus-within`) — نصف معيار المالك.
- placeholder صار `muted-foreground/60` — تباينه ينخفض من 4.78:1 إلى ~2.5:1 تقريباً، عكس اتجاه المعيار («خفيف» لا يعني «غير مقروء»).
- select ما زال `appearance-none` **بلا أيقونة chevron** — لا سهم أصلاً، لا يميناً ولا يساراً (انظر F-17).
- أزرار الحالة h-9 داخل حاوية h-11: الهدف اللمسي 36px لا 44.
- شارة «محجوبة: {sendHoldReason}» تعرض قيمة خام من قاعدة البيانات للمستخدم — إن كانت رمزاً إنجليزياً ظهر كما هو (نفس خطأ `تعذّر الإرسال: ${r}` في `message-actions.tsx:46` عند رمز غير معروف).


## 5. design-system-engineer — معيار الحقول مقاساً في الكود

المعيار: 44px موحّد · label فوق كل حقل (incl. quick-add) · حدود ناعمة رفيعة · زوايا متوسطة · خلفية فاتحة · حلقة NX-blue + تلوين label · placeholder خفيف · سهم select RTL · خطأ لطيف.

| البند | المقاس في الكود | الحكم |
|---|---|---|
| ارتفاع الحقل | `Input`/`Select`: `h-9` = **36px** (`ui/input.tsx:9,62`). استثناءات: بحث `/search` ‏h-11/h-14، فلاتر الطابور في التعديل غير الملتزم h-11 | **مخالفة من المصدر** — كل نموذج في المنصّة 36px |
| ارتفاع الزر | default `h-9` ‏36، sm `h-8` ‏32 (67 استعمالاً لـ`size="sm"`)، lg `h-11` ‏44 (3 مرات فقط)، icon ‏36 (`ui/button.tsx:19-22`). أزرار h-7/size-7 ‏**28px** في social/targeting/tasks/message-preview | أزرار القرار اليومي (اعتماد/إرسال) 32px |
| label فوق الحقل | مكوّن `Field` موجود وصحيح البنية (label فوق + hint تحت، `ui/input.tsx:38-56`) ومستعمل **131 مرة** — نقطة قوة حقيقية. لكن: `htmlFor` لا يُمرَّر في أي استعمال فعلياً (grep: صفر خارج تعريف المكوّن) فالربط label↔حقل بصري فقط، النقر على label لا يركّز الحقل وقارئ الشاشة لا يربطهما | بنية صحيحة، ربط مكسور |
| quick-add بلا label | `QuickTask` (تكليف سريع في لوحة القيادة): textarea + 3 selects بلا أي label، placeholder فقط (`quick-task.tsx:30-59`) — مخالفة صريحة لبند «incl quick-add». كذلك بحث الشركات/الفرص placeholder-only (`targeting/page.tsx:107`، `opportunities/page.tsx:122`) وفلاتر الطابور في HEAD | مخالفة موضعية متكررة |
| حدود/زوايا/خلفية | `border-input` ‏(214 16% 87%) رفيع ناعم ✓، `rounded-lg` ‏8px متوسط ✓، لكن خلفية الحقل `bg-background` ‏(96.5% فاتح) فوق بطاقة بيضاء — الحقل **أغمق من سطحه** في الوضع الفاتح، عكس «خلفية فاتحة» المقصودة (حقل أبيض/أفتح على سطح ملوّن خفيف). في الداكن نفس العلاقة مقلوبة | جزئي |
| حلقة التركيز | `focus-visible:ring-2 ring-ring` موجودة ✓ وتباين الحلقة 6.81:1 على الخلفية. لكن **لا تلوين label** إطلاقاً (لا `group-focus-within` في `Field`)، وبحث/فلاتر مخصصة تستعمل `focus:border-primary/50` بلا ring — نظاما تركيز مختلفان | نصف المعيار |
| placeholder | `placeholder:text-muted-foreground` = 4.78:1 — مقروء لكنه **بنفس قوة النص الحقيقي** فلا يُميَّز كتلميح؛ وفي مواضع `/70` و`/60` ينزل تحت AA. المعيار «خفيف» يحتاج درجة بين: ~3.5–4:1 مع بقائه مقروءاً، والأهم ألا يحمل معلومة وحده (وهو يحملها في quick-add والبحث) | يحتاج ضبطاً |
| سهم select RTL | `Select` الأساسي بلا `appearance-none` فيعرض سهم المتصفح الأصلي (موضعه يتبع الاتجاه تلقائياً — مقبول). لكن select فلاتر الطابور `appearance-none` **بلا chevron بديل** فلا مؤشر أنه قائمة أصلاً. و`pr-9/pl-8` فيزيائية لا منطقية | مخالفة في الفلاتر |
| خطأ لطيف | **غير موجود كنظام:** `aria-invalid`/`aria-describedby`/`role="alert"` = **صفر** في كل `src`. أخطاء النماذج: إما toast عام أو نص أحمر 11px تحت الزر (`message-actions.tsx:58`) بلا ربط بالحقل، واعتماد `required` الأصلي للمتصفح (فقاعة بلغة المتصفح لا المنصّة) | **غياب كامل** |

### F-03 · high · الإصلاح من المصدر واحد، لا من 131 موضعاً
رفع `Input/Select/Button default` إلى h-11 و`sm` إلى h-9 (36) كحد أدنى ثانوي، وربط `Field` تلقائياً (`useId` + `htmlFor` + `aria-describedby` للـhint) وتلوين label بـ`group-focus-within:text-primary` — ثلاث لمسات في ملفين تصلح المنصّة كلها. الخطر الوحيد كثافة الجداول؛ يُدار بمتغير `density` صريح لا بارتفاع افتراضي صغير. **هذا تغيير بصري شامل = يحتاج حكم مالك على بايلوت أولاً** (§10) لا دفعاً صامتاً.

### F-15 · medium · توكنز دلالية موجودة ثم تُتجاوز بألوان خام
`globals.css` يعرّف `--success/--warning/--info` لكن الشارات والبطاقات تستعمل `emerald-500/amber-500/sky-500` خاماً (`badge.tsx`، `stat-card.tsx`، عشرات المواضع) بدرجات مختلفة للفاتح/الداكن يدوياً. النتيجة: تغيير هوية = مطاردة مئات الكلاسات، وتباين كل درجة يُحسب وحده (وهو ما فشل في §6). كذلك `--radius: 0.9rem` لكن البطاقات `rounded-2xl` والحقول `rounded-lg` والتبويبات `rounded-xl` بلا سلّم موثّق. و`grad-bg`/`grad-text` بلا توكن نص مقابل (انظر تباين التدرج).

### F-16 · medium · أهداف لمس <44 منتشرة في أفعال حقيقية
عدّ فعلي: `size-5`×46، `size-6`×34، `size-7`×18، `size-8`×15، `size-9`×15 (كثير منها أيقونات عرض لا أهداف — التمييز مهم)، لكن الأهداف الفعلية الصغيرة موثقة: زر إزالة من قائمة المنع `size-5` ‏**20px** (`messages/page.tsx:400`)، إغلاق toast أيقونة 14px بلا padding (`toaster.tsx:54-61`)، مسح بحث ~14px، أزرار social/targeting ‏28px، ترقيم صفحات 32px (`pagination.tsx:66`)، أيقونات topbar ‏36px، تبويبات سفلية ارتفاعها 64px ✓ لكن شارتها 9px. WCAG 2.5.8 حدّه 24px و2.5.5 ‏44px — زر 20px تحت حتى الحد الأدنى AA. **التوصية:** حد أدنى 40px لأي هدف (padding حول الأيقونة لا تكبير الأيقونة)، و44 لأفعال القرار.

## 6. design-reviewer — التباين محسوباً (WCAG)

حُسبت النسب من قيم HSL في `globals.css` ودرجات Tailwind المستعملة فعلياً، مع مزج الشفافيات على سطحها الحقيقي. AA: ‏4.5:1 نص عادي، 3:1 كبير/UI.

| الزوج | النسبة | الحكم |
|---|---|---|
| نص أساسي على خلفية/بطاقة (فاتح) | 15.36 / 16.66 | ممتاز |
| muted على خلفية/بطاقة (فاتح) | 4.78 / 5.18 | يمرّ AA بلا هامش |
| muted/70 (تسمية «أدوات» 10px في sidebar) | **2.86** | **يفشل** |
| muted/80 (تنقّل ثانوي) | **3.45** | **يفشل** لنص 13px |
| muted/70 داكن | **3.77** | **يفشل** |
| شارة success فاتح (emerald-600 على emerald-500/12) | **3.37** | **يفشل** — وكل حالات «مُرسلة/وصلت/فُتحت» هنا |
| شارة warning فاتح (amber-600 على amber-500/12) | **2.91** | **يفشل بوضوح** |
| شارة info فاتح (sky-600 على sky-500/12) | **3.63** | **يفشل** |
| شارة danger فاتح/داكن | **3.86 / 3.95** | **يفشل** |
| شارة primary / muted | 8.73 / 4.56 | يمرّ |
| نفس الشارات في الداكن (400 على /12) | 6.90–8.61 | تمرّ — الداكن أصلح هنا |
| أبيض على primary فاتح / داكن (شارة تنقّل) | 10.35 / **3.00** | الداكن **يفشل** لنص 10px |
| أبيض على destructive | 4.60 | يمرّ بلا هامش |
| أبيض على طرفي التدرج فاتح (navy→teal) | 12.15 → 5.79 | يمرّ |
| أبيض على طرفي التدرج **داكن** | 6.58 → **3.08** | طرف teal يفشل لنص صغير (hero/أزرار brand) |
| حلقة تركيز على خلفية | 6.81 | ممتاز |
| حدّ حقل/بطاقة على سطحه | 1.26–1.33 | تحت 3:1 لـUI — الحقول تُعرَف بخلفيتها لا حدّها؛ مقبول جمالياً بشرط بقاء الخلفية مميزة، وهو ما يضعف في الداكن |

### F-04 · high · الخلاصة
النص الأساسي والـmuted سليمان؛ **نظام الشارات في الفاتح كله تحت AA** لأنه 600 على صبغة 12%، والداكن يعكس المشكلة في شارة التنقّل وطرف التدرج. الإصلاح درجة واحدة: 700 بدل 600 في الفاتح (emerald-700/amber-700/sky-700 ترفع النسب فوق 4.5 تقريباً — تُتحقق حسابياً قبل التطبيق)، ونص شارة داكن بلون `--primary-foreground` الداكن أصلاً (214 40% 9%) بدل `text-white` الصريح في sidebar/bottom-nav. لاحظ أن التعديل غير الملتزم استعمل amber-700/emerald-700 فعلاً في شرائحه — الاتجاه صحيح ويجب تعميمه على `badge.tsx` نفسه.

### F-17 · medium · RTL: أساس قوي، تسريبات فيزيائية
- **القوي:** `dir="rtl"` جذري، logical properties حاضرة (`ms-auto`، `ps/pe`، `border-l` للـsidebar في موضعه الصحيح RTL)، أسهم «عودة» ArrowRight و«تقدّم» ArrowLeft متسقة غالباً، ترقيم صفحات RTL واعٍ وموثّق (`pagination.tsx:5-7`)، `dir="ltr"` للبريد/الروابط/الأوقات و`dir="auto"` لنصوص الرسائل.
- **التسريبات:** 19 استعمالاً فيزيائياً `ml/mr/pl/pr` (أيقونات شارات `ml-1` تعكس موضعها)، `text-left` لأعمدة أرقام بلا تعليل (تعمل لكنها هشة)، أيقونات بحث `right-3` + `pr-9` فيزيائية (تنكسر لو ظهر LTR يوماً)، شارة جوال `-left-2`، و`hover:-translate-x-*` باتجاه ثابت. وخلط أرقام: `toLocaleString("en")` مع «ر.س» و٪ عربية وأرقام عربية مشرقية في نصوص («آخر ١٤ يوماً») — نظاما أرقام في شاشة واحدة.
- **الحكم:** لا إعادة عمل؛ قاعدة مراجعة: logical فقط في الجديد، وتوحيد الأرقام على الغربية مع tabular-nums (الموجود أصلاً في body).

## 7. creative-director — الهوية

### F-05/F-18 · high (قرار مالك) · داكن افتراضياً + gradient في كل مكان، ضد «فاتح + accent فقط»
- **الدليل:** `defaultTheme="dark"` (`layout.tsx:28`) مع `enableSystem` — أول زيارة داكنة مهما كان نظام المالك. الهوية: navy ‏`213 52% 27%` primary + تدرج navy→teal (`globals.css:13,36`) يظهر في كل PageHeader (أيقونة 48px)، sidebar logo، hero لوحة وحملة، بطاقات إحصاء primary، أزرار brand، شريط تكليف، خطوط تقدّم. التعليقات في الكود نفسها تقول «NX Admin Hub identity» — وهي هوية محظورة في Core بقرار D68 للكونسول؛ هنا منتج آخر لكن المالك حدّد للمنصّات «أسطح فاتحة، NX blue accent فقط».
- **الحكم الإبداعي:** التدرج جميل لكنه صار «خلفية» لا «توقيعاً»؛ حين كل شيء مميز لا شيء مميز، وبطاقة القرار (الطابور) تنافس زخرفة الترويسة. الاتجاه الأقوى داخل الهوية: فاتح افتراضياً، أبيض/رمادي مزرقّ هادئ، NX blue للفعل والتركيز والحالة النشطة فقط، والتدرج محفوظ للحظة واحدة (hero أو شعار). هذا **تغيير هوية = حكم بصري للمالك على بايلوت**، لا إصلاح صامت — ولهذا البايلوت في §10 فاتح.
- **ما يُحفظ:** Tajawal بكل الأوزان، tabular-nums، ظلال ملوّنة بالـnavy، grain خفيف، EmptyState بالحلقات — شخصية موجودة لا تحتاج اختراعاً.

## 8. frontend-engineer — قابلية التنفيذ والاتساق

- **F-19 · medium · مكوّنات موجودة غير مستعملة ومكررة:** Radix tabs/select/label/switch في الاعتماديات، لكن `Select`/`Label`/`TabsLite` مكتوبة يدوياً بلا سلوك Radix (أسهم، typeahead، aria). إما استعمالها أو حذف الاعتماديات — الوضع الحالي يدفع كلفة الاثنين. كذلك بحث مخصص الشكل في 4 مواضع (queue-filters، targeting، opportunities، search) بأربعة ارتفاعات/أنصاف أقطار مختلفة.
- **F-20 · medium · لا اختبارات بصرية/تباين:** `tests/` موجود لكن لا بوابة D67 آلية (تباين محسوب، overflow عند 390px، أهداف لمس). كل نتيجة في §5/§6 كانت ستُكتشف بفحص آلي واحد على التوكنز والمكوّنات الأساسية.
- **F-21 · low · تفاصيل:** `title=` ‏100 مرة مقابل `aria-label` ‏40 — tooltip أصلي بطيء ولا يعمل لمساً، يُستعمل أحياناً بديلاً عن تسمية مرئية؛ أيقونات بلا تسمية في أزرار ghost (سهم حملة `messages/page.tsx:174` بلا aria-label)؛ `animate-in` على `<details>` التحليل بلا انتقال فتح؛ صور وسائط `alt=""` إن غاب caption.

## 9. اختيار مصادر التصميم (Intelligent Design Resource Selection)

السجل: 88 مصدراً (pilot ‏28، reference ‏40، optional ‏8، alternative ‏6، hold ‏4، adapted ‏2). القاعدة: الموجود المعتمد أولاً، لا مكتبة ثانية للتوكنز، لا مدفوع/محظور، و«المسجَّل» لا يعني «المطبَّق». **لا شيء في هذا التدقيق يدّعي تطبيقاً لم يحدث** — عمود «البايلوت» اقتراح تنفيذ مستقبلي بمصدره وترخيصه، ويتحقق عند التنفيذ بتسجيل النسخة والملفات المنسوخة وLICENSE.

| المصدر | الترخيص | الحالة في السجل | القرار لهذه المنصّة |
|---|---|---|---|
| shadcn-ui/ui | MIT | pilot | **مطبَّق أصلاً** بنمطه (توكنز HSL + cva + Radix) وإن لم يُنسخ حرفياً — يُستكمل منه: Tabs/Select/Label الحقيقية بدل اليدوية، وField بـuseId. لا ادعاء نسخ جديد |
| radix-ui/primitives | MIT | pilot | **مطبَّق أصلاً** (dialog/dropdown/slot في الاعتماديات) — يُفعَّل tabs/select/label الموجودة |
| flohoeller/affectui | MIT (الحر فقط؛ Pro ممنوع) | adapted — أولوية | **مقترح للبايلوت:** decision-inbox (قراران سريعان) لممرّ «جاهزة لقرارك»، segmented-control لفلاتر الحالة، empty-state، text-field — تُنسخ ملفاتها الفعلية مع LICENSE/PROVENANCE كما في Core D70، لا تقليد CSS |
| lucide-icons/lucide | ISC | pilot | مطبَّق أصلاً — يبقى عائلة الأيقونات الوحيدة؛ tabler-icons (MIT) **مؤجَّل** منعاً لخلط عائلتين |
| tailwindlabs/tailwindcss | MIT | pilot | مطبَّق أصلاً — logical properties (`ms/me/ps/pe/start/end`) قاعدة الجديد |
| emilkowalski/sonner | MIT | pilot | **مقترح مؤجَّل:** toast الحالي يعمل؛ يُستبدل فقط إن أُريدت أخطاء ثابتة + إجراءات داخل toast. مبدؤه (الفشل يبقى) يُطبَّق الآن بلا مكتبة |
| dip/cmdk | MIT | pilot | CommandPalette موجود يدوياً — مؤجَّل حتى يثبت نقص |
| motiondivision/motion | MIT | pilot | **مؤجَّل:** حركة المنصّة CSS كافية؛ لا مكتبة لانتقال حالة واحد |
| storybookjs/storybook | MIT | pilot | **مقترح:** صفحات حالات (فارغ/تحميل/خطأ/فيض عربي) للمكوّنات الأساسية + فحص تباين آلي (D67) |
| tremorlabs/tremor | Apache-2.0 | reference | مرجع KPI فقط — لا نظام ثانٍ لبطاقات |
| recharts/recharts | MIT | pilot | مؤجَّل — TrendChart الحالي يكفي حتى حاجة جدول بديل/denominators |
| mantinedev/mantine · saadeghi/daisyui | MIT | alternative | **مرفوض هنا:** نظام توكنز منافس |
| magicuidesign/magicui | MIT | optional (marketing) | **مرفوض لشاشات التشغيل** — زخرفة لا تدخل طابور قرار |
| emilkowalski/vaul | MIT | hold (غير مُصان) | **ممنوع** — hold |
| affectui.com / impeccable.style وغيرها «check terms» | غير محسوم | reference | لا استعمال قبل حسم الحقوق؛ الحر من repo فقط |
| anthropics/skills frontend-design | check individual files | adapted | توجيه اتجاه بصري واحد + Tajawal — مطبَّق كمنهج لا كود |

## 10. البايلوت الواحد المقترح — «ممرّات قرار الطابور» (سطح واحد: رأس وفلاتر وقائمة `/messages`)

سطح واحد، داخل الهوية، قابل للتنفيذ بأمان لأنه لا يغيّر منطق الإرسال — يعيد ترتيب العرض والعدّ فقط. يُعرض على المالك بصرياً قبل أي تعميم (خصوصاً ارتفاع 44 والفاتح الافتراضي).

**التركيب من الأعلى:**
1. **شريط رقم موثوق واحد:** «بانتظار قرارك: N» حيث N = Draft+Approved المولّدة المحتوى فقط، وبجانبه أصغر: «بانتظار التوليد: M · محجوبة: K · أُرسلت اليوم: S». نفس N يظهر في شارة التنقّل ولوحة القيادة بنفس التسمية. لا رقم آخر بلا تعريف.
2. **فلاتر بمعيار المالك حرفياً:** ثلاثة حقول h-11 ‏(44px)، label فوق كل واحد يتلوّن NX-blue عند التركيز (`group-focus-within`)، حدود `border/80` رفيعة، `rounded-xl`، خلفية بيضاء على سطح الصفحة الفاتح، placeholder بتباين ~3.8:1، select بسهم chevron منطقي الموضع (`end-3`) لا فيزيائي، segmented حالة بأهداف 44 و`aria-pressed` وعدّاد داخل كل خيار. بحث بأيقونة داخل wrapper الحقل فقط (لا تنزاح مع label).
3. **ثلاثة ممرّات بعناوين قرار لا حالات تقنية:** «جاهزة لقرارك» (مولّدة: معاينة + اعتماد/إرسال بارز 44px + تعديل) · «بانتظار توليد المحتوى» (بلا أزرار قرار، سبب + منذ متى + «سيظهر هنا عند الجاهزية») · «أُرسلت وتُتابَع» (خط أنابيب + آخر حدث). المحجوبة داخل ممرّها بسبب عربي مقروء لا رمز خام. الفرز داخل الممرّ: الأقدم انتظاراً أولاً (قرار المالك لا حداثة الإنشاء).
4. **بطاقة مضغوطة:** سطر شركة+موضوع، سطر meta ‏12px كحد أدنى، شارة حالة بدرجة 700 (AA)، إجراء رئيسي واحد واضح والباقي قائمة. حذف سطر «لا تحليل» المتكرر؛ التحليل `<details>` يبقى.
5. **صحة الإرسال شريط سطر واحد** قابل للفتح، وقائمة المنع مطوية بعدّادها — القائمة تأخذ العرض الكامل.
6. **حركة:** لا animate-in للبطاقات؛ عند الاعتماد/الإرسال تنتقل البطاقة لممرّها بتمييز يخبو 600ms، وreduced-motion يلغيها. **مصدر النمط:** AffectUI decision-inbox + segmented-control (MIT حر، نسخ فعلي موثّق) فوق shadcn/Radix الموجودين — لا CSS مقلَّد يُسمّى تطبيقاً.
7. **قبول البايلوت (D67):** تباين محسوب ≥4.5 لكل نص، أهداف ≥44 لأفعال القرار، 390px بلا overflow أفقي، RTL وLTR للبريد، حالات فارغ/تحميل/خطأ لكل ممرّ، وعدد واحد متطابق في الشارة والتبويب واللوحة بلقطة واحدة.

## 11. إصلاحات صغيرة آمنة الآن مقابل مقترحات تحتاج حكم المالك البصري

### آمنة الآن (لا تغيّر الهوية ولا المنطق — تُنفَّذ وتُتحقق)
1. توحيد تعريف عدّاد الطابور في الشارة مع الطابور/اللوحة (Draft+Approved) أو تسمية الفرق صراحة؛ وتسمية شارة الوارد «آخر 7 أيام» إن بقيت كذلك. (F-01)
2. درجات شارات 700 في الفاتح داخل `badge.tsx` + نص شارة التنقّل الداكن بلون primary-foreground. (F-04)
3. `aria-label` للأزرار الأيقونية الصامتة، `aria-pressed`/`aria-current` للفلاتر والتبويبات، أدوار tabs أو Radix Tabs. (F-10/F-21)
4. أهداف لمس: padding حول أزرار 20–28px حتى 40px على الأقل (إزالة منع، إغلاق toast، مسح بحث، social/targeting). (F-16)
5. ربط `Field` بـ`useId/htmlFor` و`aria-describedby` للـhint — بلا أي تغيير بصري. (F-03 جزئياً)
6. chevron للـselect ذي `appearance-none`، وإصلاح انزياح أيقونة بحث الفلاتر إن دُمج التعديل المتوازي. (§4.3)
7. أخطاء toast ثابتة حتى الإغلاق؛ استبدال `confirm()` الجماعي بـ`ConfirmAction` بملخص. (F-12)
8. حذف سطر «لا تحليل مرفق» المتكرر؛ رابط «ردّ وارد» في اللوحة إلى `/inbox`؛ روابط عميقة من الفرصة إلى رسالتها. (F-06/F-11)
9. ترجمة رموز الحجب/الفشل الخام إلى عربي مقروء في كل موضع عرض. (§4.3)
10. إخفاء رابط MCP السرّي افتراضياً مع زر إظهار/نسخ. (F-08 — عرض فقط)

### تحتاج حكم مالك بصري (بايلوت §10 أولاً، لا دفع صامت)
1. رفع الحقول/الأزرار الأساسية إلى 44px شاملاً (كثافة كل الشاشات تتغير). (F-03)
2. الفاتح افتراضياً + حصر التدرج في لحظة واحدة وNX blue accent فقط. (F-18)
3. ممرّات قرار الطابور وإلغاء العمود الجانبي الدائم. (F-02/F-14)
4. أرضية نص 12px وإلغاء 9–11px المعلوماتية (يعيد توزيع كثافة البطاقات). (F-09)
5. إزالة animate-in من قوائم العمل. (F-13)
6. إعادة ترتيب لوحة القيادة (انتباه أولاً، hero مختصر، حذف تكرار). (F-07)

## 12. حدود هذا التدقيق
قراءة كود وحساب تباين من التوكنز، لا تصفح حيّ ولا لقطات — الأرقام الحية (77/78) من إفادة المالك وفُسّرت من الكود تفسيراً كاملاً، لكن لم تُتحقق على الشاشة. ارتفاعات/أهداف قِيست من كلاسات Tailwind لا من متصفح. أي «إصلاح» في التعديل غير الملتزم لم يُدمج ولم يُنشر وقت الكتابة. الحكم البصري النهائي للمالك على السطح المنشور، كما في كل مرة.



# القسم الثاني — الهندسة

# iSales — Deep Engineering Audit

**Scope:** `~/workspace/nx-targeting-intelligence` (Next.js 14 + Prisma 5 + Postgres, live at isales.nx.sa). Static code audit only; no platform code was edited and no build/test/deploy was run. PR #1 (campaign gates) + PR #2 (correction) are treated as merged-but-not-deployed per brief. Cybersecurity review is deferred by the owner and is **not** covered here; suppression/eligibility is discussed only as product logic.

**Roles applied:** technical-lead, software-architect, backend-engineer, mcp-architect, devops-engineer, qa-engineer, code-reviewer.

---

## 1. Executive verdict (technical-lead)

The platform has a sound core idea — one shared service layer (`src/lib/services/*`) used by both the UI server actions and the MCP tools, with send-time eligibility, suppression, daily caps, approval gating, task claiming, and an operation log. That is the right architecture for a solo-operator, agent-driven product, and several pieces are genuinely well built (atomic task claim in `services/tasks.ts`, guide read-gating, journey step de-dup intent, health endpoint, journey worker container).

It is **not safe to deploy the merged PRs as-is**, and it is not yet operable as a 24/7 system, for five reasons, in order:

1. **Deploy blocker in the merged tree.** `src/app/(app)/messages/page.tsx:82` queries `contentGenerated: false` and the queue badges read `e.contentGenerated` / `e.sendHoldReason`, but `EmailMessage` in `prisma/schema.prisma:435-493` has neither field and there is no migration for them. As checked out, this does not typecheck against the generated Prisma client, and if forced through, the query fails at runtime. Either the schema/migration half of PR #1/#2 is missing from this checkout, or the page half landed alone. **Verify before any deploy** — this is exactly the class of failure CI would have caught (there is no CI, §8).
2. **The queue's central state does not exist in the data model.** 77 of 78 queued items are template drafts whose content was never generated, yet there is no `contentState`/`templateId`/generation-task field on `EmailMessage` (`schema.prisma:435-493`), no generation queue, and `createEmailDraft` (`services/emails.ts:~176`) accepts empty/template bodies with no marker. The system cannot distinguish "ready to review" from "placeholder" except by the (missing) flag the UI now expects. This is the product's main throughput bottleneck and it is a modelling gap, not an agent-effort gap.
3. **Approval does not mean sendable, and bulk send manufactures the "approved but suppressed" state.** `approveEmail` (`services/emails.ts:~307-327`) checks only direction and (for MCP) campaign mode — not status, not eligibility, not content generation. `bulkSendCampaignDraftsAction` (`src/lib/actions/emails.ts:~30-73`) approves every Draft first, then attempts sends; a suppressed recipient therefore ends up **Approved + ineligible**, which is precisely the 1 item in the queue. Approval must become a preflighted state transition (§4).
4. **Stopped-campaign semantics contradict the owner's rule.** Open/click tracking does continue (webhook → `applyDeliveryEvent` always updates status), and immediate event-triggered journey steps still fire, but delayed and time-based follow-ups of already-sent messages are halted: `runJourneyStep` returns `skipped` for paused campaigns (`services/journey.ts:~360-378`), `runDueJourney` leaves those actions pending forever (`journey.ts:245-270`), and `checkEligibility` blocks the send with `campaign_paused` (`emails.ts:~62-70`). The engine conflates "stop new outreach" with "stop following up on mail already sent." These must be separated (§5).
5. **MCP identity is a single shared secret with zero observability.** One env token (`src/lib/env.ts:9`), compared in two route handlers, no per-provider credential, no last-use, no auth-failure record. The settings page says «جاهز» based solely on `!!env.mcpToken`, and the "test MCP" diagnostic bypasses HTTP auth entirely. The NXA 403 is therefore undiagnosable from inside the product (§6.3) — and, by code inspection, almost certainly simply "NXA's token is not the one token the server knows."

Underneath those: zero automated tests, no CI, migration-on-boot with a `db push` fallback, a hand-rolled MCP protocol layer despite the official SDK being a dependency, and several check-then-act races in the send path. All fixable incrementally; §10 separates safe small fixes from structural work.

---

## 2. Ranked technical debt

Severity: **S0** deploy/incident blocker · **S1** wrong behaviour in production paths · **S2** operability/scale risk · **S3** quality/maintainability.

| # | Sev | Finding | Evidence |
|---|-----|---------|----------|
| D1 | S0 | UI references `contentGenerated`/`sendHoldReason` absent from schema + no migration | `messages/page.tsx:82`, queue badges; `schema.prisma:435-493` |
| D2 | S0 | No CI, no tests, no test script/deps — D1-class breakage reaches `main` undetected | no `.github/`; no `tests/`; `package.json:5-15` scripts have no `test` |
| D3 | S1 | Agent can self-authorize sending: `upsert_campaign` accepts `mode: RestrictedAutoSend` + `status` + journey `auto_send`, then `approve_email`/`send_approved_email` pass their own gate | `mcp/tools.ts` `upsert_campaign` schema (~590-655); `emails.ts:~313-320` |
| D4 | S1 | Approval is not preflighted and not status-guarded (can approve Sent/Failed/Bounced, suppressed, ungenerated) | `emails.ts:~307-327`; bulk flow `actions/emails.ts:~30-73` |
| D5 | S1 | Paused campaign halts delayed/time-based journey follow-up of already-sent mail (owner rule violated); pending actions accumulate and head-of-line block the due queue (`take:100`, skipped items stay first) | `journey.ts:245-270`, `~360-378`; `emails.ts:~62-70` |
| D6 | S1 | Send path is check-then-act with no atomic claim: concurrent sends both pass eligibility/daily-cap/duplicate checks; `Queued` is treated as already-sent forever, so a crash/provider timeout strands the message; `Failed` has no retry transition | `emails.ts:334-470` (status read ~345, Queued write ~430) |
| D7 | S1 | Single shared MCP token; no named credentials, no last-use/error visibility; «جاهز» = env var non-empty; MCP diagnostic never exercises the HTTP auth path | `env.ts:9`; `api/mcp/[token]/route.ts:21-24`; `settings/page.tsx` connector card; `actions/diagnostics.ts:~41-52` |
| D8 | S1 | Webhook processing is not idempotent and status is a single mutable field: duplicate events re-fire journey evaluation, out-of-order events regress status (delivered-after-clicked, `delivery_delayed`→`Queued` after Sent), inbound duplicates create duplicate replies + duplicate founder forwards | `emails.ts` `applyDeliveryEvent` (~850-905), `recordInbound` (~640-760); `api/webhooks/resend/route.ts` |
| D9 | S1 | No content-generation state/queue: template drafts indistinguishable from finished drafts in the model; no idempotency key on draft creation, so agent retries duplicate drafts | `schema.prisma:435-493`; `emails.ts:~176-205` |
| D10 | S2 | Journey engine: `stepFired` counts *any* draft (incl. failed/queued/empty-body) as fired → no retry; empty-body/`unknown@invalid.local` drafts created; `runJourneyStep` doesn't verify trigger due-ness, journey enabled, or Won/Lost (manual/MCP can fire any step early); no claim/lock on `JourneyAction`, no attempt/error columns | `journey.ts:~85-95` (`stepFired`), `~120-195` (`executeStep`), `~360-378` |
| D11 | S2 | `getJourneyDue` is O(opportunities × steps) with an inbound-count query per opportunity, loads all outbound mail per opportunity, silently truncates at `take:500`, and bases `no_open`/`no_reply` on *any* message / *latest* send rather than the anchor message | `journey.ts:285-345` |
| D12 | S2 | Daily-cap accounting undercounts and uses server-local midnight: excludes Queued/Failed/Bounced attempts; container TZ is not pinned to Asia/Riyadh, while UI times are (`utils.ts` TZ constant) | `emails.ts:~84-95` (`countSentToday`); `docker-compose.yml` (no `TZ`) |
| D13 | S2 | Send window (`sendWindowStart/End`) and `followupEnabled` are stored and editable via MCP but never enforced in eligibility or journey execution | `schema.prisma` Campaign sending controls; `emails.ts:21-82` (no window check) |
| D14 | S2 | Eligibility is exact-address only: no domain-level suppression, no bounce-history signal, contact/company/opportunity linkage consistency not verified, campaign-less mail bypasses campaign gates entirely | `emails.ts:21-82` |
| D15 | S2 | Singleton `Setting` row holds all config/guides/history/learnings/templates as JSON; read-modify-write races (guide read-receipt vs settings save clobber each other); `updateSettings` allow-lists `landingGuidelines`, which is not a schema column → runtime Prisma error on landing-guide save | `schema.prisma:~96-135`; `services/settings.ts:8-27`; `services/message-guide.ts` receipt; `services/landing-guide.ts` save |
| D16 | S2 | Stringly-typed state: `journeyStatus`, `LandingPage.status`, `SocialPost.status/platform/kind`, `Activity.type`, `dealContractType` are free strings; `JourneyAction` and `SocialPost` use soft links with no FKs | `schema.prisma` Opportunity/LandingPage/SocialPost/JourneyAction models |
| D17 | S2 | Missing indexes on hot paths: `EmailMessage.campaignId/opportunityId/contactId/sentAt/(opportunityId,journeyStepId)`, `Opportunity.journeyStatus`, `Task.campaignId/opportunityId/claimExpiresAt`, `Contact.email`, company email fields | `schema.prisma:488-493` and model index blocks |
| D18 | S2 | De-dup without uniqueness: company (domain/name), contact (company+email), opportunity (company+need) are find-then-create races; only `Company.domain` is unique | `services/companies.ts` `upsertCompany`; `services/opportunities.ts` `upsertOpportunity` |
| D19 | S2 | Migration-on-boot for every replica + `db push --skip-generate` fallback if migrations dir looks empty; seed failure is swallowed (`\|\| echo seed skipped`) | `docker-entrypoint.sh:8-20`; `package.json` `start:prod` |
| D20 | S2 | Observability: health = DB ping only (no version/commit, worker heartbeat, last cron tick, last webhook, queue depth); `OperationLog.detail` stores full tool args (email bodies, landing HTML) with no retention, actor, duration, or result id; logging failures swallowed | `api/health/route.ts`; `mcp/tools.ts:713-749`; `services/logger.ts` |
| D21 | S3 | Hand-rolled MCP JSON-RPC despite `@modelcontextprotocol/sdk` dependency; fixed protocol version (no negotiation), no tool annotations/output schemas, batch requests run mutations concurrently via `Promise.all`, guide-gate refusals returned as successful results and logged `ok` | `mcp/server.ts`; `package.json` deps; `mcp/tools.ts` draft handlers |
| D22 | S3 | Weak tool schemas: `z.string()` for status/priority, `z.any()` for evidence/dataSources/settings blobs; `update_settings` can overwrite `mcpSettings`/`resendSettings`/`operationLimits` | `mcp/tools.ts` throughout |
| D23 | S3 | Docs drift: `docs/MCP.md` says 36 tools (actual 42), says journey time-steps run "on Claude's scheduled run" in `journey.ts` header comment vs worker reality; `.env.example` lacks `CRON_SECRET`, R2, TikTok vars that compose passes | `docs/MCP.md`; `journey.ts:1-25`; `.env.example`; `docker-compose.yml:14-29` |
| D24 | S3 | Dockerfile uses `npm install` not `npm ci` (lockfile not enforced); builder copies whole tree; no image tag/version surfaced in app | `Dockerfile:5-20` |

---

## 3. Architecture assessment (software-architect)

**What is right and should be kept**

- **One service layer, two front doors.** UI server actions (`src/lib/actions/*`) and MCP tools (`src/lib/mcp/tools.ts`) call the same `src/lib/services/*`. Send gates therefore cannot be bypassed by switching surface — with the D3 exception, which is a *policy* hole (the agent can change the policy), not a layering hole.
- **Send-time enforcement.** Eligibility is re-checked inside `sendApprovedEmail`, not only at draft/approve time, so a suppression or pause landing between approval and send is honoured (`emails.ts:355-365`).
- **Task claim with lease** (`services/tasks.ts`): conditional `updateMany` claim, 15-minute TTL, stale-lease recovery in `getPendingTasks`. This is the correct pattern and should be reused for journey actions and draft generation.
- **Guide read-gating** (message + landing guides): versioned rules, read receipt with validity window, refusal before drafting. Good product logic; its storage (JSON in singleton, global not per-actor) is the weak part (D15).
- **Journey worker as separate container** polling an internal cron endpoint (`docker-compose.yml:45-58`, `scripts/journey-cron.mjs`): follow-up does not depend on an agent session being alive. Correct instinct; execution semantics need the fixes in §5.

**Structural weaknesses**

- **The domain's two most important states are not modelled:** (a) draft content state (placeholder → generated → reviewed), (b) per-message delivery event history. Both are currently squeezed into `EmailMessage.status` + JSON blobs, which is why the queue is opaque and bounce analysis is shallow.
- **JSON-blob configuration** (`Setting` singleton, `Campaign.journey`, `Company.qualification/contactEmails/...`, `EmailMessage.media/attachments/deliveryEvents/raw`) trades schema effort now for: no FK integrity, no per-field indexing, read-modify-write races, and silent shape drift (legacy writing-guidelines shape still handled in `message-guide.ts`). Acceptable for templates/signature; not acceptable for journey steps, guide receipts, credentials, or delivery events.
- **No transactional boundaries** around multi-write operations (send = status writes + provider call; inbound = message + opportunity update + journey stop + activity + forward; upsert company = create + campaign link + completeness update + activity). Partial failures leave inconsistent state with `catch(() => {})` hiding several of them (`emails.ts` `recordInbound`, `journey.ts` `executeStep`).
- **Time handling is inconsistent:** UI pinned to Asia/Riyadh, daily caps on server-local midnight, journey `afterDays` on elapsed 24h periods, send windows unenforced. Pick one business timezone (Asia/Riyadh) and one clock abstraction; inject `now` into services for testability.

---

## 4. Backend: queue, approval, sending, bounce (backend-engineer)

### 4.1 The 78-item queue (77 ungenerated + 1 approved-suppressed)

Root cause chain:

1. Draft creation has no content-state or idempotency (`emails.ts:~176`): an agent (or template seeding) can create placeholder drafts indistinguishable from finished ones, and retries create duplicates. There is no unique constraint on (opportunity, campaign, journeyStep/template) for pending drafts.
2. Nothing owns generation: no generation task type is enforced, no claim/batch API, no MCP tool to list "drafts awaiting generation" — so generation depends on an agent session noticing, which matches the brief ("sending only when Claude/agent runs").
3. Approval/bulk-send then treats placeholders as sendable inventory (D4), and the one suppressed item got approved because bulk flow approves before it checks.

**Target design (small, not a rewrite):**

- Add to `EmailMessage`: `contentState` enum (`placeholder|generated|reviewed`), `templateId String?`, `generationTaskId String?`, `generatedAt`, `generatedBy` (credential/actor), and a partial unique index for one pending placeholder per (opportunityId, campaignId, journeyStepId/templateId).
- `approveEmail` becomes a guarded transition: only from `Draft`, only if `contentState != placeholder`, only if eligibility preflight passes (suppression/stop/contact/campaign state; daily cap may be deferred to send). Return structured hold reasons instead of throwing/approving blindly. Persist `sendHoldReason` + `holdCheckedAt` as a *cache of last preflight*, refreshed on queue read and on suppression changes — never as source of truth.
- Bulk send: preflight-partition first (sendable / placeholder / suppressed / stopped / over-cap), approve only the sendable partition, report all partitions. Fix `remaining` accounting (currently `pending.length - sent - skipped` over a `take:200` window with a per-click cap of 20 — wrong when the queue exceeds 200 or the cap breaks the loop).
- Generation as claimable work: reuse the Task lease pattern — `list_drafts_awaiting_generation` + `claim_generation_batch` + `submit_generated_content` (idempotent by draft id + content hash) MCP tools (§6.4). The internal worker can *surface* stale placeholders (age, count) even though generation itself is agent work; the queue page already wants exactly these counts.

### 4.2 Send path integrity (D6)

- Claim atomically: `updateMany({ where: { id, status: "Approved" }, data: { status: "Queued", claimToken, claimedAt } })`; zero rows → someone else owns it. Only the claim owner calls the provider.
- Treat `Queued` older than N minutes as *unknown outcome*, not success: reconcile against provider (message id / idempotency key lookup) before any resend; surface in UI as "needs reconciliation." Provider idempotency key must be server-derived (`email_<id>`), not caller-supplied, or a caller can defeat de-dup by varying it.
- `Failed` needs an explicit retry transition (`Failed → Approved` by operator, or `Failed → Queued` claim) with attempt count + last error stored on the message (currently the provider error is returned to the caller and lost).
- Daily caps: count attempts (Queued+Sent+Delivered+Opened+Clicked+Bounced) in Asia/Riyadh day bounds; enforce inside the claim transaction or accept and document the race at current volume — but do not leave it implicit.
- Enforce or remove `sendWindowStart/End` and `followupEnabled` (D13). Dead controls that look enforced are worse than absent controls.

### 4.3 Bounce rate 7.4%

At 7.4% the domain is in the platform's own "critical" band (`getSendingHealth` thresholds: warn ≥2%, critical ≥5%). Engineering contributors, beyond list quality:

- **Denominator/status loss:** health is computed from current single-value status; a message that was Delivered then Bounced, or Opened then Complained, is counted once in its final state, and `Failed`/`Queued` are excluded from `sent`. Rates are therefore approximations. Fix with a `DeliveryEvent` table (messageId, type, providerEventId unique, occurredAt, bounceType/subtype, raw) and derive status as a projection with a monotonic precedence (Clicked > Opened > Delivered > Sent; Bounced/Complained terminal-side flags, not overwrites).
- **Exact-address suppression only:** a hard bounce suppresses that mailbox; sibling mailboxes at a dead domain keep being mailed. Add domain-level suppression after hard bounce / NXDOMAIN-class failures, plus a pre-send check against bounce history for the domain.
- **No circuit breaker:** nothing pauses a campaign when bounce/complaint rates cross thresholds; health is display-only. Add an automatic sending pause (with operator notification) at critical thresholds over a rolling window with a minimum sample — product logic, owner-tunable.
- **No address verification step** in eligibility beyond a regex (`emails.ts:~28`). At minimum: role-account flagging, disposable-domain list, and syntax+MX check at company/contact ingestion time (not send time), recorded on the contact so agents stop re-adding bad addresses.
- **Inbound matching fragility** also pollutes follow-up decisions: sender matching is exact-case against company email fields while `from` is lowercased (`recordInbound`), and the parent-message fallback is "latest outbound to this sender" regardless of campaign/age. Normalize stored emails to lowercase at write; bound the fallback window.

---

## 5. Journey / follow-up engine and stopped campaigns

Owner rule from brief: *open/click tracking and journey follow-up of already-sent messages must continue on stopped campaigns; sending (new outreach) happens only when an agent runs; the follow-up engine is internal 24/7.*

Current behaviour vs rule:

| Behaviour | Current | Required |
|---|---|---|
| Webhook open/click/bounce updates message status on stopped campaign | ✅ always applied | ✅ keep |
| Immediate (delay 0) event step on stopped campaign | Fires; auto-send degrades to draft+task because `canAutoSend` checks pause (`journey.ts:~135-140`) | Follow-up of sent mail should proceed per step action; new-outreach steps should not |
| Delayed step (`JourneyAction`) due while stopped | Skipped, stays `pending` indefinitely, blocks due queue head | Execute (it follows up sent mail) or explicitly cancel with reason — not silent limbo |
| Time-based `no_open`/`no_reply` step while stopped | Surfaced by `getJourneyDue`, then skipped by `runJourneyStep` every minute | Execute as follow-up; stop only on reply/bounce/complaint/stop-outreach |
| Manual outreach stop (opportunity/company) | Blocks journey (correct — that is a do-not-contact signal) | Keep blocking; this is distinct from campaign pause |
| Reply/bounce/complaint | `stopJourney` cancels pending actions (correct) | Keep |

**Design fix:** introduce an explicit origin on every send: `origin: initial | journey_followup | manual_reply`. Campaign pause/Archive/Draft blocks `initial` only. `journey_followup` remains subject to suppression, outreach-stop, reply/bounce/complaint stop, daily caps, and send window — but not campaign pause. `checkEligibility` takes `origin`; `runJourneyStep` drops the campaign-pause skip for follow-up steps; the UI "paused since … N pending" alert then reports only genuinely blocked initial outreach. Archived campaigns: decide explicitly (recommend: follow-up completes for already-sent mail, then journey ends; no new steps scheduled after archive).

**Engine robustness (D10/D11):**

- Claim `JourneyAction` rows atomically (`pending → running` with lease) before executing; add `attempts`, `lastError`, `executedAt`. Crash-safe and replica-safe; manual MCP run and worker can no longer double-fire.
- `stepFired` should mean "a send was attempted or a queue draft was deliberately created," recorded on the action/step execution row — not "any draft exists." Failed auto-sends must retry with backoff or escalate to a task; currently a failed auto-send leaves an Approved draft and returns without creating the review task (`journey.ts:~145-165`).
- Never create drafts with empty body or `unknown@invalid.local`; if the step has no body or the company has no email, fail the action with a recorded reason and surface it.
- `runJourneyStep` must verify: journey enabled, step exists, trigger actually due (for time triggers), opportunity not Won/Lost/Replied, journey active. Manual override, if wanted, should be a separate explicit `force` flag logged as such.
- Rewrite `getJourneyDue` as set-based queries: anchor on the specific sent message each step follows, one query for inbound existence per opportunity batch, cursor pagination instead of silent `take:500`.

---

## 6. MCP audit (mcp-architect)

### 6.1 Tool inventory (42 tools, `src/lib/mcp/tools.ts`)

Safety key: **R** read-only · **W** write, naturally idempotent/upsert · **W!** write, not idempotent (retry duplicates) · **G** gated by guide-read or campaign mode · **S** can cause sending/publication.

| Tool | Purpose | Safety / idempotency |
|---|---|---|
| `get_workspace_context` | Profile, offerings, policies, limits, active campaigns — session bootstrap | R; but omits queue/health/paused campaigns (see missing) |
| `get_active_campaigns` | Active campaigns + counts | R |
| `get_campaign_details` | Campaign + companies/opportunities (take 100) | R |
| `get_writing_guidelines` | Composed message guide; records read receipt | R + side-effect receipt (global, not per-actor) |
| `search_companies` | Filter/paginate companies | R |
| `get_company_details` | Full company file | R |
| `upsert_company` | Create/update, dedup by domain/name, contact-method required | W (race-prone dedup, D18) |
| `update_company_contact_data` | Contact channels only | W |
| `get_companies_with_missing_data` | Enrichment queue | R |
| `upsert_contact` | Contact + channel eligibility | W (dedup race) |
| `get_company_contacts` | Contacts for company | R |
| `list_opportunities` | Filter opportunities | R; status/priority unvalidated strings |
| `upsert_opportunity` | Create/update, dedup company+need, contact required | W (dedup race) |
| `update_opportunity` | Status/priority/next action/follow-up | W |
| `get_pending_tasks` | Pending tasks, recovers expired leases | R + lease recovery side-effect |
| `claim_task` | Atomic claim, returns claimToken | W, correct pattern; no heartbeat/extend |
| `complete_task` / `fail_task` | Finish claimed task | W; expired-but-unreclaimed token still accepted |
| `create_email_draft` | Draft only, never sends | W! G (guide) — retry duplicates; no contentState/idempotency |
| `update_email_draft` | Edit draft; approved → back to Draft | W G |
| `get_landing_guide` | Landing guide + receipt | R + receipt |
| `create_landing_page` / `update_landing_page` | Draft landing page | W! / W, G |
| `publish_landing_page` / `unpublish_landing_page` | Toggle public page | **S**; publish is *not* guide-gated (create/update are) |
| `list_landing_pages` | Pages + views | R |
| `approve_email` | Approve for sending | **S** G (RestrictedAutoSend only) — but see D3/D4 |
| `get_email_eligibility` | Pre-send eligibility check | R |
| `send_approved_email` | Send approved + eligible | **S**; caller-supplied idempotency key; D6 races |
| `get_email_history` | Outbound/inbound history | R; status unvalidated |
| `get_inbound_emails` | Replies + classification + needsReview | R |
| `classify_inbound_reply` | Set reply class/note/suggested reply | W; deliberately non-sending |
| `get_pending_followups` | Opportunities due follow-up | R |
| `publish_briefing` | Executive briefing | W! retry duplicates |
| `save_business_learning` | Append learning (cap 200) | W! read-modify-write race on singleton JSON |
| `get_performance_summary` | Stats/funnel/campaigns | R |
| `update_settings` | Policies/offerings/limits/`mcpSettings`/`resendSettings` | W; **over-privileged** (D22) |
| `upsert_campaign` | Create/update campaign incl. mode/status/journey | W; **self-authorization hole** (D3) |
| `get_journey_actions` | Due time-steps + scheduled actions | R (expensive, D11) |
| `run_journey_step` | Execute one step now | **S**; no due-ness verification (D10) |
| `upsert_social_post` | Social draft/ready/scheduled | W; can set `published` status without publishing |
| `list_social_posts` | Social posts | R |

Protocol layer (`mcp/server.ts`): stateless JSON-RPC, `initialize` returns a fixed `2025-06-18` protocol version without negotiating the client's, `tools/list` + `tools/call` + `ping` only, no resources/prompts, no `readOnlyHint/destructiveHint/idempotentHint` annotations, no output schemas/structured content, tool errors as text with `isError`. Batch requests execute concurrently (`Promise.all`) — two mutations in one batch can race each other. Unknown-tool and invalid-args paths log correctly; guide-gate refusals are returned as normal results and logged `ok`, which corrupts error-rate visibility. The official SDK is already a dependency; either adopt it (transport, negotiation, annotations) or delete the dependency and own the hand-rolled layer deliberately.

### 6.2 Missing tools (in priority order)

1. **Queue/generation:** `list_email_queue` (partitioned: placeholder / awaiting approval / approved-sendable / held+reason), `claim_generation_batch`, `submit_generated_content`, `get_email_draft` (single, with preview-rendered HTML/text), `bulk_preflight` (dry-run of bulk send).
2. **Identity/health:** `whoami` (credential name, scopes, server version, guide versions), `get_system_health` (worker heartbeat, last cron/webhook, queue depths, sending health incl. bounce), `get_recent_operations` (own recent errors).
3. **Suppression/stop management:** `list_suppressions`, `check_suppression` (address + domain), `stop_outreach` / `resume_outreach` (exists in services, UI-only today), `archive_company`.
4. **Campaign control with safe semantics:** `pause_campaign` / `resume_campaign` as explicit transitions — and remove `mode`/`status`/journey-`auto_send` from agent-writable `upsert_campaign` fields (owner-only via UI), closing D3.
5. **Task lifecycle:** `create_task`, `cancel_task`, `extend_task_claim` (heartbeat for long research runs; 15-min lease is short for agent work).
6. **Recovery:** `retry_failed_email`, `cancel_queued_email`, `retry_journey_action`, `cancel_journey_action`, `merge_companies` / duplicate report.
7. **Read completeness:** `list_campaigns` (including paused/draft — agents currently cannot see a stopped campaign at all), `get_landing_page`, `list_briefings`, `get_sending_health`.

Also extend `get_workspace_context` into a real bootstrap: queue partitions, sending health + bounce level, paused campaigns, pending generation count, guide versions + receipt freshness, last worker tick. An agent session should not need five calls to learn the system is holding 77 placeholders.

### 6.3 The NXA 403 — diagnosis from code

The token-in-URL route has exactly one failure path: `checkToken` returns false → 403 (`api/mcp/[token]/route.ts:21-28`). That happens iff **(a)** `env.mcpToken` is empty in the running app container, or **(b)** the path token, after `decodeURIComponent`, is not character-identical to `env.mcpToken` (`utils.ts` `timingSafeEqual`, exact length + content). Nothing else in the codebase can produce this 403; there is no per-provider registry to be "not yet approved" in. Plausible causes, ranked:

1. **NXA presents a different token than the single server token** (most likely): the platform knows exactly one credential, minted for Claude. A second agent with its own token is rejected by design — there is nowhere to register it. `Setting.mcpSettings` JSON looks like it might hold MCP config, but auth never reads it; `update_settings` writing there changes nothing.
2. **Token rotated in Coolify but app not redeployed/restarted**, or env set on the wrong service; settings page and auth read the same env, so if the connector URL was copied from settings *after* the last deploy it should match — if copied before a rotation, it won't.
3. **Copy corruption:** whitespace/newline in the env value (path token is not trimmed; the Bearer route trims, the path route does not), truncated paste, placeholder `<MCP_TOKEN>` left in URL, or URL-unsafe characters in the token (`/` splits the route → 404; `+`/`=`/`%` mangle comparison; malformed `%` makes `decodeURIComponent` throw → 500, not 403).
4. **`APP_URL` pointing at a different deployment** than the one whose settings page was copied from — settings builds the connector URL from `env.appUrl` + `env.mcpToken`, so a stale `APP_URL` produces a confident-looking URL for the wrong host.
5. Empty `MCP_TOKEN` in the app container (then *every* client 403s, and settings would show «غير مُعد», so this is inconsistent with «جاهز» unless settings and the failing client hit different deployments — see 4).

Why the owner could not see any of this: «جاهز» is `!!env.mcpToken` (presence, not validity, not last successful use); the diagnostics "test MCP" calls `handleRpc` in-process and never passes through route auth (`actions/diagnostics.ts:~41-52`), so it reports success while real clients 403; auth failures are not logged anywhere (no `OperationLog` row, no counter, no last-error field).

### 6.4 Named-token-per-provider design

- **Model:** `McpCredential { id, name (unique slug: claude, nxa, …), displayName, tokenHash (SHA-256/HMAC with server pepper), tokenPrefix, scopes[], status (active|revoked), createdAt, expiresAt?, lastUsedAt, lastSuccessAt, lastErrorAt, lastErrorReason, failureCount, createdBy }`. Plaintext shown once at creation/rotation in settings; never stored, never rendered again (settings currently renders the full live token into the page — replace with prefix + rotate/revoke).
- **Routing:** keep token-in-URL for header-less clients but make it `/api/mcp/<provider>/<token>` so failures attribute to a named credential even when the token is wrong; keep Bearer on `/api/mcp` with the same lookup. Lookup by hash; constant-time compare of hashes.
- **Scopes:** `read`, `write`, `send`, `publish`, `admin-settings`. Default agent credential: read+write; `send` only where the owner intends RestrictedAutoSend; `admin-settings` (mode/status/limits) owner-UI only. This closes D3 structurally.
- **Attribution everywhere:** `OperationLog.credentialId`, guide read-receipts per credential (Claude reading the guide must not unlock NXA drafting), `approvedBy/generatedBy` = credential name, task claim records claimant credential.
- **Migration path:** on first boot with the new table empty and `MCP_TOKEN` set, import it as credential `claude` (legacy) so the existing connector keeps working; settings then prompts to rotate into a named credential and retire the env token.

### 6.5 Last-use / error visibility design

- Record auth outcomes: success updates `lastUsedAt/lastSuccessAt` (throttled write, e.g. once/minute/credential); failure writes a throttled `McpAuthEvent { providerSlug?, reason: unknown_provider|token_mismatch|revoked|expired|env_missing, tokenFingerprint (first 8 of hash), at }` — never the token itself.
- Settings "ربط Claude (MCP)" becomes a per-credential table: name, scopes, status, last used, last success, last error + reason, failure count, rotate/revoke. «جاهز» is replaced by evidence: "آخر اتصال ناجح قبل …" or "لم يتصل بعد" / "آخر محاولة فشلت: رمز غير مطابق".
- Diagnostics test must exercise the real HTTP path (self-request to the route with a one-time internal probe credential or the selected credential's prefix check) and report status code + reason — an in-process `tools/list` is a unit test, not a connection test.
- Extend `/api/health` (or an authenticated diagnostics endpoint) with: app version/commit, migration state, journey-worker last tick, last webhook received, queue partitions, bounce level. Alert (notification centre already exists) on: auth failure spike, worker silent >5 min, bounce critical, placeholder queue age >24h.

---

## 7. Data model notes (backend/architect)

- Add enums for stringly states (D16); add FKs for `JourneyAction.opportunityId/campaignId` (cascade/set-null deliberately) and `SocialPost` links or drop the columns.
- Indexes (D17) — cheapest performance work available; queue page, journey due, and eligibility all scan `EmailMessage` by campaign/opportunity/status today.
- `DeliveryEvent` table (§4.3) and `McpCredential`/`McpAuthEvent` (§6.4) are the two new tables that unlock most operability.
- Split `Setting` JSON: keep templates/signature/offerings as JSON; move guides + receipts, credentials, and operation limits into tables with optimistic locking (`version` column, conditional update).
- Money: `estimatedValue Float` vs `dealValue Int` halalas — pick integer minor units everywhere; funnel/revenue code currently converts in three places (`stats.ts`, `campaigns.ts` metrics) with subtly different annualization.
- Retention: `OperationLog.detail` (full args), `EmailMessage.raw` (full inbound payloads), `deliveryEvents` JSON — define caps/retention before they become the largest tables.

---

## 8. DevOps (devops-engineer)

**Current state:** Docker Compose on Coolify: `app` (standalone Next, healthcheck on `/api/health`), `journey-worker` (same image, 60s cron loop), `db` (Postgres 16, internal only, named volume). Entrypoint runs `prisma migrate deploy` (or `db push` fallback), seed-if-empty, then server. Push to `main` redeploys. No CI (`.github/` absent), no tests, no lint gate, no image tagging/rollback story, backups described as "host volume backup or pg_dump" with no schedule/restore drill evidenced in repo.

**Risks, ranked:**

1. **No CI gate (D2)** — typecheck/lint/build/migration-drift checks must run on every PR. D1 would have been caught by `tsc --noEmit` alone. Minimum pipeline: `npm ci` → `prisma validate` + `prisma generate` → `typecheck` → `lint` → unit tests → `next build` → migration check (`prisma migrate diff` against schema to catch missing migrations). Make it a required check; solo founder or not, this is the cheapest insurance in the whole report.
2. **Migration-on-start (D19):** every app replica races `migrate deploy` on boot (Prisma takes an advisory lock, so it serializes, but a failed migration = crash-looping app with the old version already replaced); `db push` fallback can silently diverge schema from migration history if the migrations dir is ever empty in an image; seed failure is swallowed. Safer: run migrations as a one-off release step (Coolify pre-deploy / separate job) with the app refusing to start on schema-version mismatch; remove the `db push` fallback in production images; fail loudly on seed error.
3. **Deploy safety:** no staging, no smoke test post-deploy, no documented rollback (image tag + migration reversibility), migrations must stay additive/expand-contract because old and new code briefly coexist during redeploy and the journey worker shares the image. Add: version/commit baked into image + shown in settings/health; post-deploy smoke (health, MCP `tools/list` with probe credential, queue counts); keep previous image for one-click rollback.
4. **Health/observability gaps (D20):** healthcheck proves DB connectivity only — worker death, cron-secret mismatch, webhook silence, and bounce criticality are invisible. Worker currently logs only non-empty ticks and errors to container stdout; nothing persists last-tick. Add heartbeat row updated by cron endpoint, surfaced in settings + notifications (§6.5).
5. **Config drift:** `.env.example` missing `CRON_SECRET`/R2/TikTok/`RESEND_REPLY_TO`; compose passes vars the example never mentions; `CRON_SECRET` empty → worker runs, endpoint 503s every minute, only container logs show it. Fail-fast env validation at boot (`assertServerSecrets` exists in `env.ts` but is not enforced on startup) with a clear log + health degradation.
6. **Reproducibility:** `npm install` in Dockerfile (D24) → `npm ci`; pin base images by digest; `.dockerignore` excludes `*.md` but builder still copies the full tree including `cowork/`, `docs/` — harmless, but the runner image carries Prisma CLI + migrations by design (needed for boot migrations; revisit if migrations move to release step).
7. **Backups:** define schedule, retention, and a tested restore (`pg_dump` + restore into scratch, quarterly). The DB volume is the business (companies, suppressions, history); suppression-list loss alone would cause re-mailing opted-out addresses.

---

## 9. QA (qa-engineer)

**Coverage today: zero.** No `tests/` directory, no test runner in `package.json`, no CI to run anything. Every critical path below is verified only by production use.

### Coverage map vs critical paths

| Critical path | Risk if broken | Current coverage |
|---|---|---|
| Eligibility gates (suppression, stop, pause, mode, caps) | Mailing opted-out/stopped recipients | None |
| Approve → send state machine, idempotency, duplicate guard | Double sends, stranded Queued | None |
| Bulk send partitioning/reporting | Mass wrong sends | None |
| Journey triggers (open/click/no-open/no-reply, delay, stop on reply) | Follow-up spam or silence | None |
| Webhook event application + inbound matching/classification | Wrong status, lost replies | None |
| MCP auth (both routes) + tool schema validation + guide gating | Agent locked out or ungated | None |
| Task claim/lease/complete | Duplicate agent work | None |
| Upsert dedup (company/contact/opportunity) | Duplicate CRM records | None |
| Queue counts/badges (placeholder vs ready vs held) | Operator misreads queue (already happened) | None |
| Migrations apply cleanly from empty + from previous release | Deploy crash-loop | None |

### Exact tests to add (in order)

**Unit (Vitest, no DB):**
1. `checkEligibility` matrix: suppressed, outreach-stopped (opp + company), contact ineligible, campaign paused/archived/draft/research-only, campaign cap, global cap, invalid email, campaign-less mail, follow-up origin on paused campaign (after §5 fix).
2. `parseJourney`/`normalizeStep` malformed JSON shapes; `compileGuide` channel filtering; `mergeMedia/mergeAttachments` dedup; `effectiveEmailAssets` inherit on/off; `computeCompleteness`; `hasContactMethod`; `normalizeDomain`; reply classification fixtures (interested/stop/auto-reply/quoted-footer false positive); `timingSafeEqual` length/content cases.
3. MCP `handleRpc`: initialize negotiation, unknown method, notification (no id), batch ordering, tool error → `isError`, invalid args → logged + rejected, guide-gate refusal shape.

**Integration (Vitest + ephemeral Postgres, Prisma migrations applied):**
4. Send flow: draft → approve (preflight rejects suppressed/placeholder) → send with fake provider; concurrent double-send yields one provider call; provider failure → Failed + error stored + retry works; Queued-stale reconciliation; daily cap boundary in Asia/Riyadh; duplicate content guard.
5. Bulk send: mixed queue (sendable/placeholder/suppressed/over-cap) partitions and counts exactly; paused campaign refuses without approving anything.
6. Journey: open/click immediate + delayed steps; no-open/no-reply due computation anchored correctly; reply/bounce/complaint cancels pending; paused campaign still follows up sent mail but blocks initial; outreach-stop blocks both; double worker tick fires once; failed auto-send creates task/retry.
7. Webhooks: duplicate event idempotent; out-of-order events don't regress status; bounce suppresses address + domain; inbound duplicate receiving-id stored once; reply-token matching; auto-reply doesn't stop journey.
8. MCP HTTP: valid/invalid/revoked/expired named tokens on both routes; failure recorded with reason; scopes enforced (`upsert_campaign` cannot set mode; send scope required); guide receipt per credential.
9. Tasks: concurrent claim single winner; lease expiry recovery; heartbeat extends; complete with wrong/expired token rejected.
10. Upserts: concurrent duplicate company/contact/opportunity creation converges to one row (after unique constraints).

**Contract/E2E (small, high value):**
11. Queue page counts reconcile with DB partitions (the 78-item scenario as a fixture).
12. Settings MCP card shows last success/failure from seeded auth events; diagnostics test fails when token invalid.
13. Migration test in CI: apply all migrations to empty DB; apply previous-release schema + seed data + new migrations; `prisma migrate diff` clean.

**Process:** add `test` script + Vitest; CI runs unit+integration on PR; coverage gate on `src/lib/services` + `src/lib/mcp` only (not UI) to keep the bar meaningful.

---

## 10. Code review findings (code-reviewer)

Concrete, file-level, beyond the debt table:

- `services/emails.ts` is ~925 lines mixing eligibility, rendering, sending, inbound, health, and classification storage. Split: `eligibility.ts`, `render.ts`, `send.ts`, `inbound.ts`, `health.ts`. Same for `mcp/tools.ts` (~750 lines, 42 tools in one array) — split by domain with a registry, which also enables per-domain scope checks.
- `catch(() => {})` is used as control flow in inbound/journey/activity paths; several swallow the exact failures an operator needs (journey stop, activity log, founder forward). Replace with logged best-effort helper that records to `OperationLog`.
- `any` leakage at service boundaries: `executeStep(opp as any)`, `createEmailDraft(..., "system" as any)` (OperationSource has `system` — the cast hides a type that already fits), JSON fields cast `as any` on write and re-cast on read with no runtime validation. Introduce Zod schemas for stored JSON shapes (journey, media, attachments, qualification, guide) parsed at read.
- `approveEmail`/`updateEmailDraft`/`upsertCampaign` accept partial records via allow-list loops — good pattern — but `upsertCampaign`'s allow-list includes owner-only fields (D3) and `updateSettings`' includes a non-existent column (D15). Allow-lists need per-actor variants.
- `getSettings()` creates the singleton on read (write-on-read) and races itself; seed-if-empty plus this is belt-and-braces that can still throw unique-violation under concurrency. Use upsert.
- `recordGuideRead`/`appendLearning`/`saveMessageGuide` read-modify-write the singleton JSON without version checks — concurrent agent + operator edits lose writes silently.
- `runTool` logs full args including email bodies and landing HTML into `OperationLog.detail` (D20) — log ids/hashes/sizes, not payloads.
- `getCampaignMessageGroups` and several stats functions load entire tables and aggregate in JS (`stats.ts` funnel/aging/activity series, `outreach-journey.ts` groups). Fine at current scale; add `groupBy`/SQL before company count grows 10×, and note the silent `take` truncations (500 opps, 200 actions, 100 companies) that make counts quietly wrong rather than loudly capped.
- Naming/docs drift (D23): `docs/MCP.md` tool count, journey header comment, `.env.example` completeness, `start:prod` vs entrypoint duplication (two boot paths that can diverge).
- `next lint` script with no ESLint config in repo root listing — verify it actually lints; otherwise replace with a real ESLint flat config in CI.

---

## 11. Safe small fixes now vs structural proposals

### Safe small fixes (days, low blast radius — do before/with next deploy)

1. **Resolve D1:** land the missing `contentGenerated`/`sendHoldReason` schema + migration (or revert the page queries) and prove `typecheck` + `next build` green locally. Do not deploy until then.
2. **CI minimum:** GitHub Actions — `npm ci`, prisma validate/generate, typecheck, build, migration-drift check. Required on `main`.
3. **Approval preflight:** guard status + placeholder + suppression/stop in `approveEmail`; bulk flow partitions before approving; fix `remaining` math.
4. **Close D3 cheaply:** remove `mode`, `status`, and journey `auto_send` from MCP-writable campaign fields; gate `publish_landing_page` behind landing-guide receipt like create/update.
5. **MCP visibility minimum:** log auth failures (reason + fingerprint) to `OperationLog`; settings «جاهز» → last successful MCP operation time + last auth failure; diagnostics test through real HTTP route.
6. **Stopped-campaign follow-up:** `origin` flag on eligibility + drop pause-skip for journey follow-up steps (§5) with tests.
7. **Send claim:** atomic Approved→Queued claim; server-derived idempotency key; store provider error + attempts on message; Failed retry action in UI.
8. **Timezone/caps:** pin `TZ=Asia/Riyadh` in compose; count attempts toward daily caps.
9. **Indexes:** add the D17 index set in one additive migration.
10. **Env/docs hygiene:** complete `.env.example` (`CRON_SECRET`, R2, TikTok, reply-to); enforce `assertServerSecrets` at boot; fix `docs/MCP.md` count; `npm ci` in Dockerfile.
11. **Health enrichment:** version/commit, worker last-tick heartbeat, last webhook, queue partitions in health/diagnostics.

### Structural proposals (weeks, sequenced)

1. **Named MCP credentials + scopes + per-credential receipts/logs** (§6.4–6.5), retiring the single env token.
2. **Content-generation pipeline:** `contentState` model, claimable generation batches, queue partitioning end-to-end (§4.1) — this is what unblocks the 77 placeholders permanently.
3. **DeliveryEvent table + status projection + domain suppression + bounce circuit breaker** (§4.3).
4. **Journey execution hardening:** claimed actions with attempts/backoff, set-based due computation, explicit origin semantics (§5).
5. **Test suite + CI gates** per §9, starting with eligibility/send/journey/webhook integration tests.
6. **Config decomposition:** guides/receipts/limits out of singleton JSON; enums + FKs for stringly state; unique constraints for dedup keys.
7. **Release engineering:** migrations as release step, expand-contract discipline, image versioning + rollback, backup/restore drill, staging or preview deploy for schema changes.
8. **MCP layer on official SDK** with annotations, structured outputs, and domain-split tool registry — or a deliberate decision to keep hand-rolled with negotiation + annotations added.

**Sequencing advice (technical-lead):** D1 + CI first (stop the bleeding), then approval preflight + D3 + stopped-campaign semantics (correctness of what sends), then MCP credentials/visibility (operability — the NXA 403 class), then generation pipeline (throughput), then delivery events/bounce controls (reputation). Each step is independently deployable; none requires a rewrite.



# القسم الثالث — المنتج والمحتوى والتوثيق

# iSales — Deep Audit: Product / Content Cluster

**Scope:** product-manager + documentation-engineer roles, with marketing/content and
deliverability lenses inside the product section. Cybersecurity deferred to its own cluster.
**Evidence base:** repo `~/workspace/nx-targeting-intelligence` (README.md, README.ar.md,
docs/* incl. FEATURES/ARCHITECTURE/MCP/EMAIL/INTEGRATIONS/CONFIGURATION,
docs/future/SAAS.md, docs/roadmap-automation-and-social.md, docs/operating-rhythm.md,
cowork/*, prisma/schema.prisma, prisma/seed.ts, src/lib/mcp/tools.ts,
src/lib/services/{emails,message-guide}.ts, UI copy in sidebar/login/onboarding/messages/
labels/landing-template) + owner-supplied live facts for isales.nx.sa.
**Live facts used:** queue 78 (77 ungenerated templates, 1 approved-but-suppressed);
delivery 90.2%, open 25.3%, bounce 7.4% (25), complaints 0, suppression 28;
campaigns 1 active / 2 stopped / 1 archived.
**No platform code was edited.**

---

## Executive verdict

iSales today is a **good internal operating console for one founder + one Claude**, and a
**not-yet product** for anyone else. The outreach loop (discover → qualify → draft →
approve → send → track → follow up → learn) is genuinely built and unusually disciplined
for an internal tool: approval gating, suppression, one-click unsubscribe, journey
auto-stop on reply, a versioned writing guide that Claude must read before drafting.
That discipline is the asset.

But three facts block revenue:

1. **The queue is 99% placeholder.** 77 of 78 queued items are ungenerated templates.
   The product's core promise — a personalized draft ready for approval — is not what
   the queue contains. Generation depends entirely on an external Claude scheduled
   task; the platform has no generation job, status, retry, or SLA of its own. Until
   that is fixed, every other metric (approval rate, send volume, replies) is starved
   at the source.
2. **Bounce rate 7.4% is in the code's own "critical" band (>5%)** and is a list-quality
   problem, not a sending-infrastructure problem. There is no email verification
   anywhere in the pipeline — only a regex, a suppression check, and a contact
   eligibility field that defaults to `Unknown` and passes. Sending more volume into
   this list damages the nx.sa sending domain that all future campaigns (and any
   future SaaS tenant demo) depend on.
3. **SaaS/white-label readiness is ~0% by deliberate design** — and the design document
   says so honestly (`docs/future/SAAS.md`: "deferred, not started… Nothing in the
   codebase has been changed toward it"). Single manager in env vars, singleton
   `Setting`, global unique constraints on company domain / suppression email / landing
   slug, one global MCP token, Resend/TikTok/R2 keys in env. The recorded owner task
   (subscribable white-label SaaS with landing/social/blog generation and per-client
   domain/keys) is therefore a **new product build on top of a proven internal loop**,
   not a packaging exercise. Sequencing it wrong (blog generator before tenancy,
   self-serve billing before a paying pilot) is the main strategic risk for a solo
   founder who needs cash speed.

**Positioning recommendation (detail in §1.2):** "Arabic sales OS for Saudi marketing
agencies (white-label)" is the right candidate — but only if the wedge is *agency
operations* (client workspaces, approval workflow, Arabic-first outreach + landing +
social tied to one campaign, WhatsApp), not *generation*. Generation is the feature
every substitute already has. And the fastest revenue path is **not** building
multi-tenancy first: it is selling 2–3 paid concierge pilots (one deployment per agency,
setup fee + monthly) to validate willingness to pay before the Phase 1–8 SaaS build in
`docs/future/SAAS.md` consumes a quarter.

---

# 1. Product Manager

## 1.1 What the product actually is today (evidence)

- **Single-tenant internal tool, stated plainly.** README.md: "An internal B2B
  targeting, marketing, and business-development platform for NX Solutions… the
  reasoning engine is Claude." README.ar.md: "منصة داخلية لشركة NX Solutions".
  `docs/future/SAAS.md` §1: "one company (NX Solutions), one manager account, one
  shared database with no tenant boundary."
- **No AI inside the platform, by philosophy.** No Claude API, no agent framework, no
  in-app chat (README.md, docs/ARCHITECTURE.md). Claude connects over Remote MCP
  (42 tools in `src/lib/mcp/tools.ts` — count verified) and drives everything;
  scheduling of Claude's daily run lives in the Claude subscription, not the app.
- **The loop is real and complete:** companies/opportunities/campaigns, approval-gated
  Resend sending with eligibility + suppression + idempotency, inbound reply threading
  via signed Reply-To, reply classification, event-driven follow-up journey with a
  60s cron worker, landing pages authored via MCP against a read-gated design guide,
  TikTok publishing/analytics, revenue/funnel insights, executive briefings.
- **Live usage is thin and concentrated:** 4 campaigns total, only 1 active; ~338 sends
  implied by the live rates (25 bounces ÷ 7.4%); 78-item queue of which 77 are
  ungenerated. This is a tool that has proven its mechanics, not yet its throughput
  or its repeatability across campaigns.

Severity framing for everything below: **P0** = blocks revenue or damages an asset;
**P1** = blocks the SaaS/agency motion; **P2** = quality/clarity debt.

## 1.2 Positioning clarity in the product UI

### Finding P-1 (P1): The UI positions iSales as "NX's internal Claude console," not as a product anyone can buy

Every surface a prospect would see in a demo says *internal tool*:

- Login page (`src/app/login/page.tsx`): "منصة الاستهداف والتسويق والمبيعات الذكية" +
  "تسجيل دخول المدير" + badges "دخول آمن / أتمتة ذكية / مدعومة بـ Claude". Generic
  "smart sales platform" claim, single-manager framing, Claude as the headline feature.
- Sidebar (`src/components/sidebar.tsx`): nav is a feature list (مركز القيادة، الشركات،
  الفرص، الحملات، المراسلات، صندوق الوارد، TikTok، صفحات الهبوط، الإعدادات والمعرفة،
  المتابعات والجدولة، التحليلات والقمع، سجلّ Claude والمهام) with footer
  "العقل: Claude Cowork · الذاكرة ومركز القيادة: هذه المنصة". The product literally
  tells the user the brain is someone else's product.
- Page title/metadata (`src/app/layout.tsx`): "NX Targeting Intelligence… لشركة
  NX Solutions". The name itself is an internal codename; "iSales" appears only in the
  domain. A white-label agency cannot show this to its clients, and NX cannot sell
  "NX Targeting Intelligence" to an agency that competes for the same clients.
- Hardcoded NX identity in customer-facing artifacts: `src/lib/landing-template.ts`
  ships "لماذا NX", nx.sa links, an NX WhatsApp number, and "NX Solutions" footer in
  every new landing page. There is no branding settings surface (logo, colors, name)
  anywhere — white-label currently means editing source code.

**Implication:** positioning work is not a landing-page copy task; it is a product
surface task. Before any agency pilot demo, the minimum is: product name in UI,
removable NX branding, and a value statement in agency language ("كل عميل عندك له
مساحة: استهداف، مراسلات معتمدة، صفحات هبوط، محتوى — بالعربي، وباسم وكالتك") instead of
"مدعومة بـ Claude". Claude/MCP is an implementation detail agencies should experience
as "the system drafts, you approve," not as a dependency they must understand and
subscribe to separately (see P-4).

### Finding P-2 (P2): Arabic copy quality is high for an internal tool; register and jargon need a decision before external users

Strengths, with evidence:

- Consistent, professional MSA labels throughout (`src/lib/labels.tsx`): opportunity
  statuses (جديدة/مؤهلة/تم التواصل/ردّ وارد/اجتماع/عرض سعر), campaign modes
  (بحث فقط/اعتماد يدوي/إرسال تلقائي مقيّد), outreach states (جاهزة للصياغة/لا بريد مؤكّد).
  The "لا بريد مؤكّد" vs "جاهزة للصياغة" distinction is genuinely good product Arabic —
  it names the bottleneck in the user's words.
- Empty states and explainers teach the workflow ("يعدّ Claude المسودات المخصصة بعد
  تأهيل الفرص. تظهر هنا للمراجعة والاعتماد", messages page; the retargeting
  "كيف تعمل إعادة الاستهداف؟" explainer in FEATURES/followups). Onboarding checklist
  (`src/components/onboarding-card.tsx`) is outcome-worded, not feature-worded.
- The default writing guide (`src/lib/services/message-guide.ts`) is well-crafted
  Arabic editorial policy: formal plural address, no founder name, no em-dash in
  Arabic text, one documented personalization line, no unapproved prices.

Issues:

- **Jargon leaks:** "قيمة الـ pipeline" on the command center (English noun inside
  Arabic sentence), "ARR" unexplained, nav item literally "TikTok" (a channel name as
  a section — breaks the moment Buffer/other channels arrive; the recorded task is
  multi-channel social), "MCP" and "Resend" in onboarding hints ("اربط Claude عبر MCP"،
  "اضبط الإرسال (Resend)") — fine for the founder, fatal for an agency account manager.
- **Awkward coinages:** "مكسوبة/خاسرة" for Won/Lost (مكسوبة reads as "earned profit,"
  not "deal won"; "تم الفوز بها/خسرناها" or "مغلقة – فوز" would land better),
  "التحليلات والقمع" (القمع alone is opaque; "تحليل مسار المبيعات" clearer),
  "جهات الحملة" (mission-control table) is understandable only after opening it.
- **Register decision pending:** UI is formal MSA; the owner's settled customer-copy
  style is unified Saudi colloquial. For an agency-facing product, MSA UI + colloquial
  marketing is defensible, but it should be a *decision*, recorded, not an accident —
  especially because the writing guide mandates formal plural for outbound messages
  while agency clients may want their own tone per client. Per-workspace tone is a
  white-label requirement hiding inside a copy detail.

### Finding P-3 (P0): The queue is the product's bottleneck — 77/78 ungenerated

Live: queue 78 = 77 ungenerated templates + 1 approved-but-suppressed. Read that as a
product manager: **the approval queue, the screen the whole philosophy is built around
("Claude drafts, human approves"), currently contains almost nothing approvable.** The
one item that did get approved cannot be sent (suppressed recipient) — meaning approval
happened without a final eligibility signal in front of the approver, or suppression
landed after approval and nothing re-flagged the item until send was attempted.

Root causes in code/process:

- **Generation is external and unowned.** Drafts are created by Claude in a scheduled
  Cowork task (docs/operating-rhythm.md). The platform records placeholders/templates
  but has no generation job model: no status (pending/generating/failed), no retry, no
  "generated at/by which run," no alert when placeholders age. If the Claude task
  doesn't run, runs partially, or hits subscription limits, the queue silently fills
  with templates and the founder discovers it by opening the page.
- **Placeholder and ready items share one queue and one count.** A queue badge of 78
  that means "1 decision needed" trains the user to ignore the badge — the exact
  failure mode the notification design (FEATURES.md: "badge reflects real pending
  work and shrinks as you act") was built to avoid.
- **Campaign concentration:** 1 active / 2 stopped / 1 archived. With one live
  campaign, there is no portfolio learning (which sector/offer/message wins), and the
  77 placeholders are presumably one campaign's backlog — a single point of stall.

Fix direction (product, not code): split the queue into "بانتظار التوليد" (system's
problem, with age + last generation attempt + one-click re-trigger) vs "بانتظار
اعتمادك" (human's problem, count = real decisions); block approval of ungenerated
items; re-check eligibility at approval time and surface "محجوبة: في قائمة المنع" on
the card, not at send failure. Success metric: median placeholder age < 24h,
approval-queue count = items a human can actually act on.

### Finding P-4 (P1): "Bring your own Claude" is the hidden pricing/UX problem of the SaaS motion

The architecture's proudest decision — no AI in the platform, Claude via MCP — becomes
the agency product's biggest friction:

- An agency subscriber needs: iSales subscription **+** a Claude subscription with
  Cowork/custom-connector capability **+** the skill to configure a token-in-URL MCP
  connector and scheduled tasks from `cowork/` playbooks **+** their own Resend (and
  per the recorded task, Buffer) keys. That is four vendors and a technical setup
  before the first draft. GoHighLevel/Instantly sell "log in and send."
- Quality/throughput then depend on the client's Claude plan limits and whether their
  scheduled task ran — support burden lands on NX ("your product didn't generate")
  for a component NX doesn't control. P-3 is this problem already, with the founder
  himself as the operator.
- The counter-argument is real: MCP-native is genuinely differentiating (the client's
  own AI, their data, no per-token margin for NX, model upgrades free), and Saudi
  agencies are exactly the segment already experimenting with Claude. But it must be
  **packaged** as a feature ("مساعدك الذكي الخاص يشتغل داخل منصتك") with a guided
  connector setup inside onboarding — not exposed as raw MCP/token plumbing in
  Settings, which is how it reads today.

Decision needed before SaaS build: (a) BYO-Claude as the model, with onboarding that
hides MCP entirely; or (b) NX-hosted generation (API costs, margin, but one login).
This decision changes pricing, support, and the tenancy design (per-workspace MCP
token vs server-side keys). Do not build Phase 1–3 of SAAS.md before deciding.

## 1.3 Substitute test — why would an agency pay NX?

Owner's standing rule: test the obvious substitute first.

| Substitute | What agency gets | Why iSales could still win | Where iSales loses today |
|---|---|---|---|
| **GoHighLevel** | CRM, funnels, email/SMS/WhatsApp, white-label SaaS resale, huge template ecosystem | Arabic-first RTL product + Arabic writing-guide enforcement; Saudi context (WhatsApp-first, local sectors); approval-gated AI drafting instead of blast automation | GHL is already white-label, already multi-client, already billed. iSales has none of the three. Feature-for-feature comparison is unwinnable; only the Arabic/agency-operations wedge works |
| **Apollo / Instantly / Smartlead** | Lead database + cold-email sequencing + deliverability tooling at scale | Saudi company discovery is not in Apollo's database quality tier; Arabic personalized drafting + landing/social in one campaign; human approval as a compliance/trust story | Deliverability: they ship verification, warmup, rotation. iSales ships a regex (see §1.5). Any agency comparing bounce rates walks away |
| **Claude/ChatGPT alone + spreadsheet** | Drafting, research, content — free-ish, already subscribed | Memory: suppression, journey state, reply threading, funnel, learnings persist across runs; approval queue; sending infrastructure with compliance (unsubscribe, eligibility) | This is the real competitor for a small agency. The pitch must be "the system remembers and enforces; the chat forgets" — which is true today and should be the demo script |
| **Buffer / native social tools** | Multi-channel scheduling | Social tied to the same campaign/landing/lead loop, Arabic content drafted against the writing guide | Today: TikTok-only publishing; Instagram/Snapchat exist as labels in `SocialPost.platform` and UI icons with no publishing behind them. Buffer integration is a roadmap doc, not code |
| **Do nothing / hire SDR** | Human judgment, relationships | Cost per qualified conversation; consistency of follow-up (the journey engine never forgets) | A human doesn't bounce 7.4% or leave 77 placeholders. Reliability is the sale; current live numbers argue against it until P-3/P-5 are fixed |

**Verdict:** the wedge is *Arabic sales operations for agencies* — client workspaces,
approval workflow, writing-guide enforcement, campaign = outreach + landing + social +
blog under one brief, WhatsApp-native follow-up. The recorded task list (landing
generation, social generation, blog articles, client domain/keys) is necessary but
**not differentiating as generation features**; every substitute generates. What they
don't do is run an Arabic agency's client book with approval and memory. Roadmap
sequencing in §3 reflects this: tenancy + approval + deliverability before blog.

## 1.4 SaaS / white-label readiness gaps (with file evidence)

Readiness scorecard against the recorded task. "Gap" = what must be built, not a
criticism of the internal tool, which never claimed these.

| Capability | Status | Evidence |
|---|---|---|
| Multi-tenancy / workspaces | **Absent** | No `Workspace`/`User`/`Membership` models in `prisma/schema.prisma`; `Setting` is a singleton (`id @default("singleton")`); docs/future/SAAS.md Phases 1–4 not started |
| Auth / seats / roles | **Single manager** | `src/lib/auth.ts`: credentials checked against `ADMIN_EMAIL`/`ADMIN_PASSWORD` env; session = `{email}` only, no role/workspace claims. No signup, invite, password reset, or client-approval role |
| Billing / plans / limits enforcement | **Absent** | No billing code or provider (Tap/Stripe named only as candidates in SAAS.md §3); `operationLimits` exists but is a self-imposed guardrail in the singleton Setting, not a plan entitlement |
| Onboarding | **Internal checklist only** | `src/components/onboarding-card.tsx`: 5 steps assuming the founder (company profile, offering, connect Claude via MCP, Resend, first campaign). No account creation, workspace wizard, domain verification flow, or sample data. `prisma/seed.ts` seeds NX-specific fiction (نظام إدارة الشحنات، "من 2500 ريال/شهر", a logistics campaign) — a new tenant would inherit NX's fake pricing if seeded as-is |
| Per-client Resend / keys | **Env-global** | `src/lib/env.ts`: `RESEND_API_KEY`, `RESEND_FROM`, TikTok client key/secret, R2 keys, `MCP_TOKEN` all process env. Resend *domains* UI exists (settings/resend-domains.tsx, services/resend-domains.ts) but operates on the single env key's account. No encrypted per-workspace secret storage (SAAS.md §6 flags this as future work) |
| Per-client domain (landing) | **Absent** | Landing pages live at `isales.nx.sa/landing/<slug>`; `LandingPage.slug` is globally `@unique`; no custom-domain model, DNS verification, or per-tenant slug namespace (SAAS.md landing section lists all as future) |
| Per-client MCP | **One global token** | Token-in-URL against env `MCP_TOKEN`; SAAS.md Phase 3 requires token→workspace resolution. Today any holder of the URL operates the whole platform |
| White-label branding | **Hardcoded NX** | layout metadata, login copy, `landing-template.ts` (NX name/links/WhatsApp), sidebar footer. No branding settings model |
| Landing generation/publishing | **Built (single-tenant)** | MCP create/update/publish + read-gated Landing Design Guide + sanitized public render + view counting + campaign linking. This is the most SaaS-ready module — needs tenancy + domain + branding, not a rebuild |
| Social generation/publishing | **TikTok only** | Full TikTok OAuth/publish/analytics; `SocialPost.platform` allows instagram/x/snapchat but no publishing path exists for them; Buffer is docs/roadmap-automation-and-social.md only — zero Buffer code (grep: only Node `Buffer`) |
| Blog / articles | **Absent entirely** | No article/blog model, route, or MCP tool (grep across src/prisma/docs: nothing). This is net-new: model, editor, public render, SEO, guide — do not underestimate as "another landing page" |
| Data isolation hazards (pre-tenancy) | **Global uniques will collide** | `Company.domain @unique`, `Suppression.email @unique`, `LandingPage.slug @unique` are global. Two agencies targeting the same company, or suppressing the same address, or wanting slug "offer" collide. Suppression is especially sensitive: tenant A's unsubscribe must not silently block tenant B — and legally/ethically the reverse question (shared suppression) needs a policy decision |
| Super-admin / operator console | **Absent** | SAAS.md Phase 7. Solo founder operating tenants without it = manual DB work per support issue |

**Effort honesty:** SAAS.md's 8-phase plan is well-sequenced and its core decision
(one codebase, NX = tenant #1, shared DB + `workspaceId`) is right. But it is a
multi-week focused build touching every query, *before* billing/onboarding/branding/
blog/Buffer. For a solo founder under liquidity pressure, building all of it before
the first agency pays is the classic trap. §3 sequences a paid-pilot shortcut
(instance-per-agency) ahead of it.

## 1.5 Deliverability diagnosis — 7.4% bounce (marketing/deliverability lens)

### The numbers, decoded

Implied sends ≈ 338 (25 ÷ 7.4%). Delivered ≈ 305 (90.2%). Opened ≈ 86 (25.3% of
sent; ~28% of delivered). Complaints 0. Suppression 28 = 25 bounces + ~3
unsubscribes/manual. The code's own thresholds (`getSendingHealth`,
`src/lib/services/emails.ts`): bounce ≥2% warn, ≥5% critical; complaint ≥0.1% warn,
≥0.3% critical. **Live bounce is 1.5× the critical threshold.** Complaints at 0 and a
healthy open rate say recipients who *can* be reached don't hate the mail — this is
not a content/spam problem. It is an address-quality problem.

### Root cause chain (evidence)

1. **No verification step exists.** `checkEligibility` validates format with a regex
   (`/^[^@\s]+@[^@\s]+\.[^@\s]+$/`), checks suppression, outreach-stop, campaign
   status/limits, and — only if a `contactId` is attached — contact eligibility.
   There is no MX check, no SMTP/mailbox verification, no disposable/role-account
   policy, no catch-all detection anywhere in the codebase.
2. **`Unknown` passes.** `Contact.emailEligibility` defaults to `Unknown`
   (schema.prisma) and eligibility only blocks `Ineligible`/`Unsubscribed`. The
   cowork research playbook even instructs starting contacts at Unknown — correct
   for honesty, but the send gate treats Unknown as sendable, so the honesty never
   converts into a verification task.
3. **Company-level generic emails bypass contact checks.** Companies carry
   `email/salesEmail/procurementEmail/adminEmail` slots; drafts to a company address
   without a contact skip the contact-eligibility branch entirely. The operating
   rhythm mandates finding an "official" email (inquiry@/info@/sales@) on the company
   website — exactly the class of address that is most often unmonitored, mistyped on
   the site itself, or dead after a domain migration. Scraped-from-website ≠ verified.
4. **Discovery rewards volume.** Campaign `companiesPerRun` (default 10) +
   `minQualification` gate *fit*, not *reachability*. A qualified company with a dead
   info@ counts as progress until it bounces.
5. **Health metric can't localize the problem.** `getSendingHealth` is all-time,
   platform-wide: no rolling 7/30-day window, no per-campaign / per-source /
   per-domain breakdown, no bounce-reason split (hard vs soft vs blocked — Resend
   webhook payloads land in `deliveryEvents` but aren't aggregated). After a fix, the
   all-time rate will stay "critical" for weeks, hiding improvement; before a fix,
   it can't tell you which campaign or discovery source is poisoning the list.
   Denominator also excludes `Failed`/`Queued`, and open rate is computed on sent,
   not delivered — both flatter the picture slightly. (Apple Mail Privacy Protection
   inflates opens further; 25.3% should be read as "not terrible," not as engagement
   proof. Click and reply rates are the honest signals — not in the live facts
   provided, which is itself a reporting gap.)

### Fix sequence (ordered; stop the bleeding before adding volume)

1. **Pause and protect (immediate).** Keep the 1 active campaign at low daily volume
   or pause sending to unverified addresses entirely until step 2 lands. Every send
   at 7.4% bounce spends nx.sa domain reputation that Business Hub and future tenant
   demos also need. Do not "send through it" to dilute the rate.
2. **Verify before draft, not after bounce.** Add a verification gate between
   qualify and draft: syntax + MX + mailbox verification (a verification API or
   Resend-adjacent service; cost per check is trivial vs domain damage), role-account
   flagging (info@/sales@ = sendable only with explicit acceptance + lower priority),
   and store `verifiedAt`/method on the contact/company email. `Unknown` must stop
   passing the send gate for cold outreach.
3. **Clean the existing book.** Re-verify all company/contact emails not yet mailed;
   suppress hard-invalid; the 28 already suppressed stay suppressed. Audit the 77
   queued placeholders' recipients *before* generation — generating personalized
   drafts for dead addresses wastes the scarcest resource (Claude runs + founder
   review).
4. **Instrument properly.** Rolling 7/30-day health, per-campaign and per-discovery-
   source bounce, hard/soft/blocked split from webhook payloads, reply rate as a
   headline KPI next to open rate. Alert on 7-day bounce ≥2%, not all-time ≥5%.
5. **Ramp discipline.** Per-domain daily caps with gradual increase, separate
   subdomain for cold outreach vs transactional/main brand mail (the reply subdomain
   pattern already exists — extend the thinking to the sending domain), SPF/DKIM/
   DMARC verified in the Resend domains UI (the tooling exists; confirm alignment,
   don't assume).
6. **Only then** resume volume, with a hard rule: 7-day bounce <2% sustained before
   any campaign's daily limit increases; ≥5% auto-pauses the campaign (the journey/
   pause machinery already supports this pattern).

**Success criteria:** bounce <2% on rolling 30 days, zero sends to unverified
addresses, reply rate tracked per campaign. Until then, deliverability — not
features — is the product's credibility ceiling with any agency that knows email.

## 1.6 Message-quality system

### What exists (genuinely strong)

- **Read-gated writing guide:** versioned mandatory/recommended/forbidden rules,
  channel-scoped, composed with campaign instructions; `create_email_draft` /
  `update_email_draft` refuse (`read_guidelines_first`) until Claude has read the
  current version within its validity window (docs/EMAIL.md, services/message-guide.ts).
  This is a real editorial-control system, not a prompt in a doc — and it is exactly
  the kind of thing an agency can sell to its clients ("your brand rules, enforced").
- **Analysis attachment design:** every draft can carry `languageReason`,
  `companyAnalysis`, `formatRationale`, `targetingAdvice` (schema.prisma EmailMessage),
  rendered under the message in the queue ("تحليل Claude ونصائح الاستهداف"), so the
  approver sees *why*, not just *what*. The MCP tool description and
  cowork/marketing-task.md both instruct "أرفق دائماً" (always attach).
- **Consistency machinery:** platform-managed signature, merge tags resolved at send,
  campaign default assets merged unless opted out, sanitized two-part (HTML+text)
  sending, one-click unsubscribe headers.

### Finding P-5 (P1): The analysis attachment is instructed, not enforced — and live drafts prove it

Owner context states the analysis attachment is missing on drafts. Code explains why:
in `src/lib/mcp/tools.ts`, `create_email_draft`'s schema marks `languageReason`,
`companyAnalysis`, `formatRationale`, `targetingAdvice`, and `targetingReason` all
`.optional()`. The only hard gate is the guide read-receipt. So the system's most
differentiating review feature depends on Claude remembering an instruction in a tool
description — and when it forgets, the UI's only response is a muted line: "لا تحليل
مرفق — عدّل الرسالة لإضافة…" (messages page), i.e. the founder is asked to write the
analysis himself, inverting the product's purpose.

Same pattern elsewhere: no draft quality gate at all — no minimum personalization
check (the guide mandates one documented line; nothing verifies it), no placeholder/
merge-tag residue check, no length band, no link/CTA presence, no price-claim check
against approved offerings, no duplicate-body detection across recipients. The
roadmap doc proposed a pre-approval quality check (length, ≥1 link, no placeholders)
— still unbuilt. Templates (`Setting.emailTemplates`) exist as storage + editor
prefill but ship empty (`@default("[]")`, seed doesn't populate), so "start from
template" is a dead control until the founder authors templates — another
cold-start gap an agency would hit on day one.

**Fix direction:** make the four analysis fields required in the MCP schema for
campaign drafts (allow explicit "لا ينطبق: سبب" rather than absence); add a
deterministic pre-approval checklist surfaced on the card (personalization line
present, no `{{…}}` residue, CTA present, length in band, recipient verified —
linking §1.5); ship 3–5 Arabic starter templates (cold intro / follow-up / WhatsApp
short) so the template system is alive on first login. Measure: % drafts with full
analysis = 100% by construction; founder edit-rate per draft trending down.

### Finding P-6 (P2): Content modules are uneven — landing is product-grade, social is a channel, blog is a promise

- **Landing:** guide-gated generation, branded starter skeleton, publish/unpublish,
  SEO fields, view counts, campaign linking. Missing for agency use: lead capture/
  form handling on the page itself (CTA is WhatsApp/link), per-page conversion
  attribution back to opportunity, A/B variants. Views without conversions will
  disappoint an agency reporting to a client.
- **Social:** TikTok publish + analytics is deep; everything else is a label. The
  recorded task says Buffer per client — that is the right shortcut (one integration,
  all channels) vs building Instagram/X/Snapchat natively, but today neither exists.
  Content generation itself is Claude-via-MCP (`upsert_social_post`) with no
  calendar, no per-client brand guide equivalent to the writing/landing guides —
  the guide pattern should extend to social before volume content starts.
- **Blog:** absent. For agencies, blog value is SEO/AEO for their clients; that needs
  keyword/topic workflow, internal linking, and publishing to the *client's* domain —
  which collides with the custom-domain gap (§1.4). Sequencing blog before domains
  produces articles on isales.nx.sa that no client can use.

---

# 2. Documentation Engineer

Overall: this repo's documentation is **above average** — English docs + Arabic
playbooks, a docs index, a changelog grouped by date, a stated "docs updated alongside
every change" rule, and an honest future/SAAS.md that records decisions instead of
re-litigating them. The findings below are drift, not absence. But drift in the
*operational* docs (cowork playbooks) is dangerous because Claude executes them.

### Finding D-1 (P1): cowork/followup-task.md contradicts the suppression policy — Claude will over-suppress

- `cowork/followup-task.md` step 3: "إن طلب المستلم التوقف، فعّل ذلك بوضع أهلية جهة
  الاتصال = Unsubscribed عبر upsert_contact."
- `docs/EMAIL.md` (and the code's deliberate design): "**Replies never
  auto-suppress**… Suppression is an explicit opt-out only… never guessed from reply
  text," with `requested_stop` as a review flag for the founder to judge.

The playbook instructs the exact behavior the platform was redesigned to prevent
(EMAIL.md notes the old behavior "produced false opt-outs"). Since Claude follows the
playbook, this is a live operational bug in documentation form. Fix the playbook to
match: classify via `classify_inbound_reply`, flag, never set Unsubscribed from reply
text.

### Finding D-2 (P2): Tool counts disagree everywhere; actual = 42

- docs/ARCHITECTURE.md diagram: "35 constrained tools."
- docs/MCP.md: "All 36 tools."
- docs/README.md index: "all 37 tools."
- `src/lib/mcp/tools.ts`: **42** registered tools (counted).
- README.md tool summary and `cowork/SKILL.md` tool list are both stale subsets —
  missing, among others, `get_writing_guidelines`, `update_email_draft`,
  `classify_inbound_reply`, all five landing tools, `upsert_social_post`/
  `list_social_posts`, `update_settings`, `upsert_campaign`, journey tools. An
  operator (or Claude) reading SKILL.md doesn't know landing/social/classification
  exist. Generate the tool list from code, or stop stating counts.

### Finding D-3 (P2): README.ar.md describes a product that no longer exists

Arabic README says: six sections (actual nav: 12 items), Docker = 2 services (actual:
app + db + journey-cron), "لا يوجد جدولة داخل التطبيق" (the journey cron worker
schedules sends 24/7; only *Claude's* scheduling is external — a distinction the
English docs make and the Arabic one doesn't), tool list missing ~half the tools, no
mention of landing pages, TikTok, inbox, writing guide, or revenue tracking. Since
the owner and any Arabic-speaking agency evaluator read Arabic first, the stalest doc
is the most-read one. Either regenerate it from README.md or mark it archived with a
pointer.

### Finding D-4 (P2): FEATURES.md contains two contradictory Settings sections

FEATURES.md describes Settings twice: first as "a gradient hero with a
setup-completion ring, a sticky scrollspy section index," later as "a master-detail
shell (NX Admin Hub style): a horizontal pill nav… over the navy identity." Both
can't be current. One is a leftover from a redesign. Same class of drift:
docs/operating-rhythm.md "العوائق المفتوحة حالياً" lists blockers (unapproved website
pricing, reply-loop webhook confirmation, deploy permanence) that are months stale
relative to the changelog, and its morning-round prompt predates the writing-guide
gate (no `get_writing_guidelines` step — a Claude following it literally gets
`read_guidelines_first` refusals) and the analysis-attachment requirement.

### Finding D-5 (P2): Roadmap doc is unmarked history

docs/roadmap-automation-and-social.md proposes Buffer social, dedup, awaiting-reply
views, dwell-time — much of which was built differently (TikTok direct instead of
Buffer; dedup/journey/retargeting shipped) — with no status header. A reader can't
tell proposal from plan from done. Add a status banner ("superseded by TikTok
integration; Buffer deferred to SaaS phase") or move to docs/future/.

### Finding D-6 (P2): No user-facing help / agency onboarding docs exist

All docs are builder/operator docs. There is no Arabic user guide, no "connect your
Claude" walkthrough for a non-technical agency user, no deliverability setup guide
(DNS records exist in-app, but the *why* — warmup, verification, bounce thresholds —
is nowhere a client would read), no pricing/packaging doc. For the concierge-pilot
motion (§3) this is the difference between founder-led onboarding calls and a
repeatable handover. Minimum viable set: 1-page Arabic quick-start, connector setup
with screenshots, sending-domain checklist, approval-queue operating rhythm
(adapted from operating-rhythm.md, de-NX-ified).

### Docs strengths to keep

- future/SAAS.md decision record (one codebase, NX = tenant #1, phased plan, risks
  table) — exactly right, and it made this audit's §1.4 possible.
- EMAIL.md's precision on suppression/classification semantics; MCP.md safety rules;
  DATABASE.md model-by-model coverage; CHANGELOG discipline.
- The "documentation is updated alongside every change" convention — the drift above
  is concentrated in Arabic/operational docs, suggesting the rule is enforced for
  English engineering docs only. Extend the checklist to cowork/* and README.ar.md.

---

# 3. Prioritized roadmap — revenue speed for a solo founder

Principle: **cash before architecture.** Every phase must either produce revenue,
protect the sending asset, or unlock the next paid step. Blog generation and
self-serve billing are explicitly *later*, however prominent they are in the recorded
task list — they don't sell the first agency.

## NOW (weeks 0–3): make the loop trustworthy, sell the pilot

1. **Deliverability triage (§1.5 steps 1–3):** pause/limit unverified sending, add
   verification gate, clean the book, audit the 77 placeholders' recipients before
   generating anything. *Why first: protects nx.sa reputation; every demo metric
   depends on it.*
2. **Queue honesty (P-3):** split ungenerated vs awaiting-approval, block approving
   placeholders, eligibility flag on the card (the 1 approved-suppressed item should
   be impossible to miss). Add generation-age visibility + re-trigger.
3. **Analysis enforcement (P-5):** required analysis fields in MCP schema +
   deterministic pre-approval checklist + 3–5 Arabic starter templates.
4. **Playbook/docs safety fix (D-1, D-4 prompt):** followup-task suppression
   contradiction; operating-rhythm prompt updated for writing-guide gate. One hour,
   prevents real damage.
5. **Sell 2–3 concierge agency pilots** on the current codebase, instance-per-agency
   (separate deployment + DB per agency on Coolify — no tenancy build needed):
   setup fee + monthly, NX configures their Resend/domain/Claude connector, agency
   approves drafts for *their* clients. Pitch = Arabic sales operations + approval +
   memory (§1.3), demo = live loop with fixed queue/deliverability numbers.
   *This is the revenue event. Everything else is preparation for it.*

## NEXT (months 1–3, only if pilots pay): productize what pilots proved

6. **Decide BYO-Claude vs hosted generation (P-4)** from pilot evidence (setup pain,
   generation reliability, support load).
7. **Multi-tenancy Phases 1–4** (SAAS.md): workspaceId everywhere, query scoping +
   isolation tests, per-workspace MCP token, per-workspace encrypted keys
   (Resend/Buffer), global uniques → per-workspace uniques, suppression policy
   decision. NX becomes tenant #1; pilots migrate in.
8. **White-label surface:** branding settings (name/logo/colors), de-NX the landing
   template + login + metadata, per-workspace writing/landing/social guides,
   client-approval role (agency's client can view/approve without full access —
   the feature agencies actually resell).
9. **Buffer integration** (per-workspace key) for multi-channel social; social guide
   using the existing guide-engine pattern; content calendar.
10. **Landing conversion layer:** lead form + attribution to opportunity/campaign,
    custom domains per workspace.

## LATER (after paying tenants exist): scale motions

11. **Blog/articles module** with client-domain publishing + SEO workflow (needs
    custom domains from step 10 to be worth anything).
12. **Self-serve onboarding + billing** (Tap), plan limits enforcement, super-admin
    console (SAAS.md Phases 5–8).
13. **Deliverability productization:** verification credits, warmup guidance,
    per-tenant health dashboards — turns §1.5's fix into a selling point vs
    Instantly-class substitutes.
14. WhatsApp Business API (official) replacing manual wa.me, once an agency pays for
    the volume that justifies it.

## Kill / validation criteria

- **Pilot validation (end of NOW):** ≥2 agencies pay a setup fee within 3 weeks of
  outreach to a focused list (e.g. 15–20 Saudi marketing agencies), OR ≥1 pays +
  2 sign LOI with a start date. If zero pay after real demos with fixed
  queue/deliverability numbers, the agency-SaaS thesis is wrong *at this packaging* —
  do not build tenancy; pivot iSales back to internal use + done-for-you outreach
  service (sell the outcome, not the platform).
- **Deliverability gate:** rolling-30d bounce <2% and zero unverified sends before
  any volume increase or pilot go-live on a client domain. If verification can't get
  Saudi generic-address lists under 2%, the channel mix must shift (WhatsApp-first,
  email only to verified named contacts) — a positioning change, not a tuning tweak.
- **Generation reliability:** placeholder median age <24h and ≥90% of qualified
  opportunities get a full-analysis draft within one run cycle, sustained 2 weeks.
  If BYO-Claude can't hit this in pilots, hosted generation becomes mandatory —
  reprice before building tenancy.
- **Unit economics check before NEXT:** pilot monthly fee must cover hosting +
  support hours at a solo-founder rate with margin; if each agency needs >4 founder
  hours/month of hand-holding after onboarding, it's a service, price it as one or
  stop.
- **Tenancy build kill-switch:** if pilots churn before month 3 for reasons other
  than missing tenancy (i.e. the loop itself doesn't produce replies/meetings for
  their clients), stop Phase 1–4. Multi-tenancy multiplies a working loop; it cannot
  rescue a loop that doesn't convert. Track per-pilot: drafts approved → sent →
  replies → meetings. No replies = no product, regardless of architecture.

---

## Appendix: severity index

| ID | Finding | Severity |
|---|---|---|
| P-3 | Queue 77/78 ungenerated; generation external & unowned; approved-but-suppressed item | **P0** |
| §1.5 | Bounce 7.4% (critical band); no email verification; Unknown passes; all-time health metric | **P0** |
| P-1 | UI positions as NX-internal Claude console; hardcoded NX branding; no product name | P1 |
| P-4 | BYO-Claude friction/pricing/support undecided | P1 |
| §1.4 | SaaS gaps: tenancy, auth/seats, billing, onboarding, per-client keys/domain, blog absent, Buffer absent, global uniques | P1 |
| P-5 | Analysis attachment optional in schema despite "always" instruction; no draft quality gate; empty templates | P1 |
| D-1 | followup-task.md contradicts never-auto-suppress policy | P1 |
| P-2 | Arabic copy: jargon leaks (pipeline/ARR/MCP/TikTok nav), awkward coinages, register undecided | P2 |
| P-6 | Landing lacks conversion attribution; social TikTok-only; blog absent | P2 |
| D-2–D-6 | Tool-count drift (35/36/37 vs 42), stale README.ar.md, duplicate Settings docs, unmarked roadmap, no user docs | P2 |
