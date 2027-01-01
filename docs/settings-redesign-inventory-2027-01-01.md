# جرد عناصر «الإعدادات» قبل إعادة التصميم (2027-01-01)

شرط المالك: نفس العناصر والحالات والبيانات والأزرار والروابط والنصوص بالضبط،
إعادة تصميم فقط بنفس أسلوب #94–#96/#100/#103 (تدرجات teal، بطاقات rounded-[22px]،
أيقونات Lucide خطية بلا إطارات، أرقام إنجليزية).

## الهيكل
- [x] الترويسة: «الإعدادات» + «اختر قسم من القائمة. كل قسم مهمة وحدة، والتغيير ينحفظ من نفس القسم.»
- [x] SettingsShell: تنقّل تبويبات بمجموعات (الأساس/الإرسال/التواصل/الربط الخارجي/النظام)، شارة مكتمل/ناقص، hash، لوحة مفاتيح RTL، لوحة واحدة ظاهرة
- [x] كل قسم: أيقونة، عنوان، وصف، شارة مكتمل/ناقص، سطر «الناقص: … ليش يهم: …» أو سبب الاختياري

## الأقسام العشرون (بنفس الترتيب والمعرفات)
- [x] setup الربط والإعداد: قائمة إعداد (معلومات الشركة/ربط MCP/أول حملة) + نسبة إنجاز، بطاقة الربط وحالاته
- [x] business وش نبيع ولمن: نموذج معلومات الشركة (settings-form)
- [x] writing قواعد الرسائل والإرسال: guide-editor (قنوات/معاينة بريد وواتساب) + بطاقة تعليمات واردة
- [x] landing قواعد صفحات الهبوط: guide-editor
- [x] scheduling وقت الإرسال وحدوده: scheduling-form (وقت وحدود/متابعة وإيقاف وتشغيل/رد وارتداد/دفعة وحدة) + dispatcher-status-panel
- [x] sending الإرسال والردود: بطاقتا المرسل والردود والتوقيع، domain-verify، resend-dns، resend-domains
- [x] deliverability سلامة الإرسال: delivery-stop-panel (كل القيم القابلة للتعديل كما هي)، health-panel، فحص النطاق، حالة تعذر الجلب
- [x] booking حجز الاجتماعات + حالة تعذر الجلب
- [x] whatsapp واتساب: whatsapp-activation-guide + حالة تعذر الجلب
- [x] phone الهاتف: إعدادات المزود وسجل المكالمات
- [x] triggers المحفزات السعودية: القواعد والأحداث ومصادرها
- [x] connect ربط الذكاء الاصطناعي (MCP): رابط موصل مقنّع، صلاحيات، آخر نشاط
- [x] providers مزودو الذكاء الاصطناعي (ai-access-panels)
- [x] apikeys مفاتيح API: مفتاح جديد + مفاتيحك (ai-access-panels)
- [x] connectors موصلات CRM
- [x] webhooks Webhooks: صادرة وواردة وسجل تسليم
- [x] storage التخزين وصور الأنشطة: حالة R2 والمفاتيح الناقصة، صور معتمدة/نشاط، رفع صورة نشاط
- [x] tools الاختبار والصلاحيات: diagnostics + صلاحيات الذكاء + test-data-panel
- [x] sounds الأصوات والتنبيهات: sound-settings
- [x] danger حذف كل البيانات: reset-data بتأكيده

## المكونات المشمولة
page, settings-shell, settings-form, scheduling-form, delivery-stop-panel,
dispatcher-status-panel, health-panel, domain-verify, resend-dns, resend-domains,
guide-editor, ai-access-panels, diagnostics, test-data-panel, sound-settings,
whatsapp-activation-guide, reset-data (+ loading/error كما هي).

## نتيجة المقارنة بعد التعديل
كل العناصر أعلاه موجودة — التعديل classes فقط، بلا حذف نص أو زر أو حقل أو حالة
(تحقق آلي بمقارنة المحتوى بعد تجريد className لكل ملف معدّل).
