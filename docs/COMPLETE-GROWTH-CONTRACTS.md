# عقود الباك-إند الكامل للنمو — للواجهة (2026-12-29)

هذا المستند هو العقد بين فرق الواجهة والباك-إند. كل خدمة/action/route أدناه
منفّذة ومختبرة (منطق نقي + تكامل ضد Postgres تجريبي). الواجهة لا تحتاج أي
منطق إضافي: تعرض المدخلات/المخرجات كما هي.

## قواعد سلامة ملزمة (لا تتغير من الواجهة)

- صيغة الرسائل v5 وحدود الإرسال والنافذة وأوضاع الاعتماد لم تُمس.
- A/B مطفأ افتراضياً لكل خطوة؛ التفعيل من إعداد الخطوة فقط.
- قنوات الاتصال/LinkedIn مهام مالك فقط. واتساب: **يدوي افتراضياً** (مهمة +
  نص جاهز + رابط wa.me يرسل منه المالك)؛ الإرسال عبر مزود فقط إذا فعّل
  المالك المزود من الإعدادات + موافقة opt-in صريحة + قالب معتمد خارج نافذة
  24 ساعة. الأساسي Meta WhatsApp Cloud API بحساب NX مباشرة (رسوم Meta فقط،
  بلا اشتراك وسيط)، والبديل 360dialog خلف نفس الواجهة. الافتراضي معطّل.
- التغذية للمشتركين المؤكدين (double opt-in) فقط، وتخرج فوراً عند
  رد/حجز/إلغاء. خطواتها مهام — لا إرسال تلقائي جديد في أي مكان.
- المحفزات السعودية تعمل على بيانات موجودة في iSales أو إدخال يدوي أو
  webhook وارد فقط — لا مصدر بيانات سجل/مناقصات حي. كل قاعدة وحدث يحمل
  `source` صراحة: `existing` (بيانات موجودة في المنصة) / `manual` (إدخال
  يدوي) / `webhook` (Webhook وارد) + `sourceLabel` عربي جاهز للعرض.
- الأسرار (مفاتيح موصلات/واتساب/Webhook) مشفرة AES-256-GCM، والواجهة ترى
  حالة مقنّعة فقط (`{configured, masked}`) — لا قيمة في Git ولا في أي رد.

## طبقات الوصول الثلاث

1. **Server actions** (`src/lib/actions/growth-complete.ts`): كلها تتطلب جلسة،
   تأخذ `FormData`، وترجع `{ok, ...}` أو `{ok:false, error}` بالعربي.
2. **Admin JSON API** (`/api/growth/[...path]`): جلسة مطلوبة (401 بدونها).
   GET للقراءة وPOST للكتابة بجسم JSON. الجدول أدناه.
3. **Public API**: الحجز والاشتراك وزيارات الصفحات وWebhook واتساب.
   ⚠️ خطوة تكامل مطلوبة من فريق الواجهة (خارج نطاق الباك-إند): إضافة
   `"/api/booking", "/api/subscribers", "/api/page-visits"` إلى `PUBLIC_PATHS`
   في `src/middleware.ts` حتى لا تُحوّل لصفحة الدخول. `/api/webhooks/*`
   عامة أصلاً.

## 1) A/B

- `GET /api/growth/ab?campaignId=` →
  `{campaignId, campaignName, overall: AbVerdict|null, steps: [{stepId, stepName, abEnabled, splitPercentB, verdict}]}`.
- `AbVerdict`: `{a:{sent,clicked,replied,clickRate,replyRate}, b:{...},
  winner, suggestedWinner, metric:"reply"|"click", zScore, pValue,
  confidencePercent, significant, note}`. `winner` = المتقدم؛
  `suggestedWinner` = لا يُعبأ إلا بدلالة إحصائية (z-test لفرق نسبتين،
  p<0.05) وهو وحده القابل للتطبيق بدون force. `note` عربي جاهز للعرض.
- `POST /api/growth/ab/apply-winner` `{campaignId, stepId, winner?, force?}` →
  `{ok, winner, loserStopped, verdict}` أو `{ok:false, error}`. يوقف الخاسر
  ويجعل نص الفائز نص الخطوة للرسائل القادمة فقط؛ القائمة لا تتغير.
- Action: `applyAbWinnerAction(FormData: campaignId, stepId, winner?, force=1?)`.
- MCP: `get_ab_results_by_step` (قراءة)، `apply_ab_winner` (كتابة محروسة).

## 2) الاهتمام والساخنون والإشعارات

- `interestScore` يرجع `{score, level, reasons[], factors:[{key,label,points}]}`
  — اعرض `factors` كقائمة أسباب عربية بجانب الدرجة.
- `GET /api/growth/hot?q=&level=hot|warm&minScore=&campaignId=&limit=` →
  `[{opportunityId, companyId, companyName, status, interest, phone, whatsapp}]`.
- عند سخونة شركة: مهمة عاجلة واحدة/يوم (idempotent) + إشعار داخل المنصة.
- `GET /api/growth/notifications?unread=1&kind=&take=` → `{items, unreadCount}`؛
  `POST /api/growth/notifications/read` `{id?}` (بدون id = الكل).
  الإشعارات غير المقروءة تظهر أيضاً في جرس `getNotifications()` الحالي
  (مجموعة «تنبيهات المنصة») وتُحسب في الشارة.
- Actions: `markNotificationReadAction(id)`, `markAllNotificationsReadAction()`.

## 3) مهام القنوات

- `GET /api/growth/channel-tasks?status=&channel=&companyId=&opportunityId=&dueBefore=`
  → مهام مع `companyName, phone, actionLink` (tel:/wa.me يدوي), `overdue, label`.
  القنوات: `call|whatsapp|linkedin|email_review|meeting_reminder|nurture|trigger|reply_followup`.
  الحالات: `pending|done|snoozed|cancelled` مع `dueAt, snoozedUntil, completedAt, result, cancelReason`.
- `POST /api/growth/channel-tasks` إنشاء؛ `.../complete {id,result?}`؛
  `.../snooze {id,until}`؛ `.../cancel {id,reason?}`.
- Actions مقابلة: `createChannelTaskAction, completeChannelTaskAction,
  snoozeChannelTaskAction, cancelChannelTaskAction`.
- قاعدة إيقاف موحدة: رد بشري/حجز/إيقاف شركة/إغلاق فرصة يلغي كل مهام
  القنوات المعلقة في النطاق تلقائياً.

## 4) الشركة

- `GET /api/growth/company-summary?companyId=` → `{company, outreach:{stopped,
  stoppedAt, stoppedReason, stoppedBy}, interest, opportunities:{total,
  byStatus, nextFollowupAt}, email:{sent,opened,clicked,replied,bounced},
  pendingChannelTasks, upcomingBookings, callLogs, triggerFacts}`.
- إيقاف/استئناف الشركة كلها: الخدمات القائمة `stopCompanyOutreach /
  resumeCompanyOutreach` وأكشناتها في `actions/opportunities.ts` كما هي.
  رد بشري واحد يوقف رحلات الشركة كلها + مهام قنواتها + تغذيتها (مختبر DB).

## 5) سلامة الإرسال

- `GET /api/growth/deliverability` → `{periods:{"7","30","90":{days,input,
  health}}, trend30:[{date,sent,delivered,bounced,complained,opened,clicked}],
  alerts:[string]}`. تجاوز الحدود ينشئ إشعاراً داخل المنصة (مرة/يوم) من
  نبضة الكرون؛ الإيقاف الصحي القائم يبقى صاحب قرار الإيقاف.
- `GET /api/growth/deliverability/dns?domain=nx.sa&selectors=resend,google` →
  `{ok, domain, overall:"ok"|"warn"|"fail", checks:[{kind:"spf"|"dkim"|"dmarc",
  status:"ok"|"warn"|"fail"|"missing", record, detail, fixAr}],
  dkimSelectorsChecked}`. فحص DNS فعلي؛ `fixAr` إرشاد إصلاح عربي لكل فشل.

## 6) الردود المحفوظة والوارد

- `GET /api/growth/saved-replies?intent=&all=1` (تُزرع الافتراضية أول قراءة)؛
  `POST /api/growth/saved-replies {label,body,intent?}`؛
  `POST .../saved-replies/update {id,patch}`؛ `POST .../saved-replies/delete {id}`.
- `GET /api/growth/inbox?q=&intent=&classification=&state=open|done&box=inbox|archive|trash&take=&skip=`
  → `{items (مع replyIntent وreplyIntentLabel), total, intentCounts, classCounts}`.
  النوايا: `price|meeting|details|not_now|not_interested|has_solution|unknown`،
  تُصنف عند الوصول وتُحفظ في عمود `replyIntent`.
- `POST /api/growth/inbox/intent {id,intent}` تصحيح وحفظ؛
  `POST /api/growth/inbox/next-task {id,channel?,title?,instructions?,dueAt?}`
  يربط الرد بمهمة تالية (افتراضي: مكالمة لنية اجتماع، وإلا متابعة رد).
- Actions: `createSavedReplyAction, updateSavedReplyAction,
  deleteSavedReplyAction, setReplyIntentAction, linkReplyToNextTaskAction`.

## 7) Pipeline والحجز

- `GET /api/growth/pipeline?campaignId=` → `{stages:[{status,label,items}],
  forecast}`؛ `GET /api/growth/pipeline/forecast` → `{pipelineSar, weightedSar,
  openCount, byStage:[{status,label,count,valueSar,probabilityPercent,
  weightedSar}], note}`.
- `POST /api/growth/pipeline/move {opportunityId,status,nextAction?,followupAt?,
  outcomeReason?,dealValueSar?}` → `{ok,from,to}` + سجل نشاط. قواعد إغلاق
  Won/Lost القائمة مفروضة (قيمة/سبب).
- إعدادات الحجز: `GET/POST /api/growth/booking/settings`
  `{slug?, enabled, title, description, durationMinutes, bufferMinutes,
  minNoticeHours, maxDaysAhead, timezone, weeklyHours:{"0":[["09:00","17:00"]]}}`
  (المفتاح يوم الأسبوع 0=الأحد، أوقات جدارية بمنطقة الإعدادات).
- عام: `GET /api/booking/[slug]` → `{enabled, settings:{slug,title,description,
  durationMinutes,timezone}, slots:[{startsAt,endsAt,localLabel}]}`؛
  `POST /api/booking/[slug] {name,email,phone?,companyName?,startsAt,notes?}` →
  `201 {ok, booking:{id,startsAt,endsAt,timezone}, cancelToken}` أو خطأ عربي
  (منع تعارض + تحقق أن الموعد من القائمة فعلياً).
  `POST /api/booking/[slug]/cancel {bookingId,cancelToken}`.
- الحجز ينشئ مهمة تذكير + إشعاراً + سجلاً، ويخرج من التغذية ويلغي مهام
  المطاردة. لا بريد تأكيد تلقائي — التأكيد عبر مسارات قائمة بموافقة.
- CalendarSync adapter قابل للتبديل (`demo` افتراضي بلا حساب؛ `live` عبر
  موصل `calendar` يرجع خطأ صريح حتى يُوصل مزود فعلي — لا ادعاء مزامنة).
- Actions: `updateBookingSettingsAction, cancelBookingAction,
  moveOpportunityStageAction`.

## 8) الرحلات

- `GET /api/growth/journey?campaignId=` → `{journey, validation}`.
- `POST /api/growth/journey/validate {journey}` → `{ok, errors:[{stepId,field,
  message}]}` رسالة عربية لكل خطأ (موضوع/نص فارغ، معرف مكرر، قناة غير بريد
  بـ auto_send، A/B بلا نسخة B أو نسبة خارج 5–95، أيام انتظار، حد 12 خطوة).
- `POST /api/growth/journey/simulate {campaignId, events:["opened"|"clicked"|
  "replied"|"bounced"|"booked"|"none"], journey?}` → `{validation, simulation:
  {steps:[{stepId,name,channel,trigger,outcome:"fires"|"skipped"|"exits",
  detail}], exitReason}}` محاكاة نقية لشركة افتراضية.
- `POST /api/growth/journey/save {campaignId,journey}` يرفض الحفظ عند أي خطأ
  تحقق ويرجع `errors`. `.../journey/step/add|remove|reorder|update`.
- خطوة واتساب تقبل `whatsappTemplateName/whatsappTemplateLanguage` للمزود؛
  بدون تفعيل مزود تبقى مهمة يدوية.
- Actions: `saveJourneyAction, addJourneyStepAction, removeJourneyStepAction,
  reorderJourneyStepAction`.

## 9) النماذج والتغذية والزيارات

- عام: `POST /api/subscribers {email,name?,phone?,consent:true,consentSource?,
  utm?}` → `{ok,status:"pending",subscriberId,confirmToken,confirmExpiresAt}`
  (التوكن يُسلّم عبر مسار معتمد قائم؛ الخدمة لا ترسله). بلا موافقة صريحة =
  رفض. `GET /api/subscribers/confirm?token=` يؤكد (انتهاء 48 ساعة) ويدخل
  التغذية. `DELETE /api/subscribers {email}` إلغاء + خروج تغذية.
- نموذج صفحة العرض: `captureLandingLead` يقبل الآن `consent` و`utm`؛ الموافقة
  مع بريد تبدأ double opt-in وترجع `subscriberId/confirmToken`.
- `POST /api/page-visits {slug?,path?,visitorKey?,referrer?,utm:{source,medium,
  campaign,term,content},email?,companyId?,contactId?,subscriberId?}` يربط
  الزيارة بشركة/جهة/مشترك عبر البريد أو المعرفات ويزيد عدّاد الصفحة.
- `GET /api/growth/subscribers?status=&q=`؛ `GET /api/growth/conversion?days=`
  → `{visits,uniqueVisitors,leads,confirmedSubscribers,bookings,
  leadRatePercent,subscribeRatePercent,bookingRatePercent,byUtmCampaign}`.
- التغذية: 3 خطوات مهام (ترحيب/قيمة/اتصال) للمؤكدين فقط؛ نبضة الكرون
  تقدّم المستحق؛ الخروج فوري عند رد/حجز/إلغاء مع إلغاء مهامها المعلقة.

## 10) المحفزات السعودية

- `GET /api/growth/triggers/rules` → قواعد مع `source` و`sourceLabel` وعدد
  أحداثها. `POST /api/growth/triggers/rules {name,kind:"cr_expiry"|
  "license_expiry"|"tender_match"|"new_branch",source:"existing"|"manual"|
  "webhook",withinDays?,action:"task"|"opportunity",intervalHours?}`.
- `POST .../triggers/rules/update|delete`؛ `POST .../triggers/evaluate {id?}`
  (بدون id = كل المستحقة؛ الكرون يقيّم المستحقة بجدولتها `nextEvaluateAt`).
- `POST .../triggers/manual-fact {companyId, commercialRegExpiresAt?,
  licenseExpiresAt?, tenderMatches?, newBranchAt?}` إدخال يدوي موسوم المصدر.
- `GET .../triggers/events?status=&companyId=` أحداث مع `source/sourceLabel`
  وحالتها وتحويلها (taskId/opportunityId)؛ `POST .../triggers/events/dismiss`.
- Webhook وارد موقّع قائم `POST /api/webhooks/incoming` (HMAC بـ
  `ISALES_WEBHOOK_SECRET`): نوع `saudi_trigger` يخزن الحقائق على الشركة
  بمصدر `webhook` ويرجع `{ok,triggers,source:"webhook"}`.
- Actions مقابلة كلها في `growth-complete.ts`.

## 11) Webhooks صادرة والموصلات وMCP

- `GET /api/growth/webhooks` (أسرار مقنّعة)؛ `POST /api/growth/webhooks
  {name,url,events?}` → `{endpoint, secretOnce}` السر يظهر مرة واحدة؛
  `.../webhooks/update|delete|test`؛ `GET .../webhooks/deliveries?endpointId=&status=`.
  التوقيع `X-iSales-Signature: sha256=HMAC(body)`؛ إعادة محاولة بتراجع
  1/5/30/120/720 دقيقة حتى 5 محاولات ثم `dead`؛ الكرون يعيد المستحق.
  https إلزامي (http لـ localhost فقط) والشبكات الداخلية مرفوضة.
- `GET /api/growth/connectors` → Brevo/HubSpot/Zoho/هاتف/تقويم بحالة مقنّعة
  ووضع `demo|live`. `POST .../connectors/save {provider,enabled?,mode?,config}`
  (حقول سرية فارغة = إبقاء المخزن)؛ `.../connectors/test`؛
  `.../connectors/sync` يزامن **المهتمين فقط** (ساخن/دافئ، حد 50)؛ الوضع
  التجريبي يعدّ المرشحين ويرسل لا شيء.
- MCP: قراءة حرة (`get_ab_results_by_step, search_hot_companies,
  get_company_summary, get_channel_tasks, get_deliverability_center,
  check_domain_dns, list_saved_replies, search_inbox, get_pipeline_forecast,
  get_booking_slots, validate_journey, get_conversion_report,
  list_trigger_rules, list_webhook_endpoints, list_connectors,
  get_whatsapp_settings`) وكتابة محروسة بإذن مالك جديد `allowGrowthWrites`
  (افتراضياً ممنوع، يظهر تلقائياً في إعدادات صلاحيات MCP):
  `apply_ab_winner, upsert_saved_reply, delete_saved_reply, upsert_trigger_rule,
  evaluate_trigger_rule, create_webhook_endpoint, update_booking_settings,
  move_opportunity_stage, log_call, complete_channel_task, set_reply_intent,
  save_journey`. الأسرار لا تمر عبر MCP أبداً.

## 12) الهاتف

- إعدادات عبر موصل `phone` (demo/live)؛ `POST /api/growth/phone/test` →
  `{ok,mode,detail}` صريح عن عدم وجود مزود حي موصول.
- `POST /api/growth/phone/calls {phone,companyId?,opportunityId?,direction?,
  status?,outcome?,durationSec?,transcript?,summary?,nextAction?,followupAt?}`
  يسجل على الخط الزمني وينشئ مهمة متابعة لنتائج callback/not_now/interested/
  meeting_booked. `GET /api/growth/phone/calls?companyId=&opportunityId=`
  مع `outcomeLabel` عربي.
- Adapter قابل للتبديل (`PhoneProviderAdapter`: demo/live seam) — خط SIP
  مستقبلي يوصل خلف نفس الواجهة دون تغيير العقود.

## 13) واتساب (Meta أساسي، 360dialog بديل)

- `GET /api/growth/whatsapp/settings` → `{enabled, mode:"manual"|"demo"|"live",
  provider:"meta"|"dialog360", phoneNumberId, wabaId, displayPhone,
  accessToken:{configured,masked}, appSecret, verifyToken, apiKey360,
  lastTestAt, lastTestOk, lastError, note}`. الافتراضي `enabled:false,
  mode:"manual"`.
- `POST /api/growth/whatsapp/settings` حفظ (أسرار تندمج؛ live عبر Meta يحتاج
  `accessToken+phoneNumberId`، عبر 360dialog يحتاج `apiKey360` — وإلا رفض).
  لا اشتراك ولا تفعيل رقم ولا إرسال فعلي دون قرار المالك وبيانات حسابه.
- `POST /api/growth/whatsapp/test` اختبار اتصال (يدوي = نجاح توضيحي، تجريبي
  = محاكاة، حي = نداء مزود فعلي).
- opt-in: `GET /api/growth/whatsapp/opt-ins?status=`؛
  `POST /api/growth/whatsapp/opt-in {phone,optedIn,source?,companyId?,contactId?}`.
  الإلغاء يوقف فوراً ويلغي مهام واتساب المعلقة للشركة.
- إرسال: `POST /api/growth/whatsapp/send {phone,body?,templateName?,
  templateLanguage?,templateParams?,companyId?,opportunityId?}` يفرض: وضع
  مزود مفعّل + opt-in صريح + نص حر داخل نافذة 24 ساعة فقط + قالب معتمد
  خارجها (حي). أي رفض يرجع `{ok:false,error,fallback:"manual"}` فتعرض
  الواجهة المهمة اليدوية ورابط wa.me.
- قوالب: `GET /api/growth/whatsapp/templates`؛
  `POST /api/growth/whatsapp/templates {name,language?,category?,body}`
  (اسم Meta: حروف صغيرة/أرقام/شرطة سفلية؛ ينشئ طلباً عند المزود أو سجلاً
  محلياً بالوضع اليدوي)؛ `POST .../whatsapp/templates/sync` يجلب القائمة
  والحالات من المزود.
- سجل: `GET /api/growth/whatsapp/messages?phone=&companyId=&status=` حالات
  `queued|sent|delivered|read|failed|received`.
- Webhook Meta: `GET /api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=&hub.challenge=`
  يرجع التحدي عند تطابق التوكن؛ `POST` موقّع `X-Hub-Signature-256` بسر
  التطبيق (بدون سر مهيأ يرفض الكل): حالات التسليم تحدّث السجل، والوارد يفتح
  نافذة 24 ساعة، وكلمات الإلغاء توقف opt-in فوراً، ورد الشركة يوقف رحلاتها
  ومهامها وتغذيتها.
- خطوة رحلة واتساب: يدوي/مزود من إعدادات واتساب؛ عند رفض المزود ترجع
  للمهمة اليدوية تلقائياً — الخطوة لا تضيع أبداً.
- Actions: `saveWhatsAppSettingsAction, testWhatsAppConnectionAction,
  setWhatsAppOptInAction, createWhatsAppTemplateAction,
  syncWhatsAppTemplatesAction, sendWhatsAppMessageAction`.

## جداول جديدة (migration إضافية واحدة)

`20261229120000_complete_growth_backend`: Notification, JourneyTask,
SavedReply, BookingSettings, Booking, Subscriber, NurtureEnrollment,
PageVisit, TriggerRule, TriggerEvent, WebhookEndpoint, WebhookDelivery,
ConnectorConfig, CallLog, WhatsAppOptIn, WhatsAppMessage, WhatsAppTemplate +
أعمدة إضافية: Company (حقائق محفزات)، EmailMessage (replyIntent)،
LandingLead (consent/utm/subscriberId). كلها إضافية — لا حذف ولا تعديل قائم.

## نبضة الكرون

`/api/cron/journey` صارت تنفذ أيضاً: تقييم محفزات مستحقة، إعادة Webhook
مستحقة، تقديم تغذية مستحقة (مهام)، إيقاظ مهام مؤجلة، تنبيه سلامة إرسال.
لا شيء منها يرسل بريداً أو واتساب.
