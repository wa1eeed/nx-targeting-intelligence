# iSales UX standard (owner-confirmed 2026-12-29)

Binding for every page and every future feature. The owner judges the
outcome once (before/after screenshots); corrections become rules here so
they are never repeated. The expert owns discovering flaws the owner did
not name — this standard is applied proactively, not only on request.

## The five rules

1. **One page = one job.** One prominent primary action; everything else
   secondary or hidden until needed. No duplicate navigation, no duplicate
   counters (sidebar only; exception owner-ordered 2026-12-29: message
   work-section tabs carry readable count circles — they are work queues,
   not duplicate navigation), no description repeating the title, no text
   longer than its need. Advanced detail on demand (disclosure), never
   dumped on first view.
2. **Employee scenarios, not page shapes.** Review each page through real
   tasks («وش أرسل اليوم؟»، «جاني رد، وش أسوي؟»، «أبغى أوقف شركة»).
   If a task needs three pages, the page is wrong however pretty it is.
3. **Five-second test.** On opening any page: where am I, what is my
   status, what is the next step — answerable in five seconds.
4. **Delete / merge / hide first.** Every review starts with what to
   remove, before anything is added. Removal creates clarity.
5. **Owner verdict once.** Before/after screenshots per page (desktop +
   mobile); accepted corrections are written here as standing rules.

## Card standard (platform-wide, no exceptions)

One anatomy everywhere — opportunities, companies, campaigns, tasks,
messages, hot board, landing pages (`src/components/ui/entity-card.tsx`):

```
Wide card (container ≥64rem): labeled data columns, fixed widths,
aligned across every card in the list — reads like a calm table.
[leading]  Title — one line        [stat column] [stat column]  [badge] [›]
           Context — one line      label/value   label/value
Narrow card (mobile, half panels): same stats as a divided grid under
the title. Badge always in the end zone, never crowding the title.
No dead empty half in RTL; balance comes from columns, not filler.
```

- No paragraphs, no text stuffing inside a card. Full text lives on the
  detail page. Max one status badge in the fixed place; priority is an
  accent edge or one meta item, never a second competing badge row.
- **Click contract:** a card with a detail page is clickable as a whole
  (stretched link), with chevron, hover border tint, visible keyboard
  focus, Enter opens. Inner buttons/links sit above and never open the
  card by accident. A card that opens nothing has no pointer cursor, no
  hover effect, no chevron — no lying affordance. No dead or
  half-clickable cards anywhere; verified by actually clicking.
- Same density, padding, radius, badge shape and date format everywhere.

## Opportunity ↔ company (no entity confusion)

- The card represents the **opportunity**: its stage, value, next step and
  date belong to the opportunity. The **company is the context**: name,
  city/activity at secondary visual weight, with a clear link to the
  company page.
- **Short display name** (`src/lib/opportunity-display.ts`): the long
  `need` sentence never appears in full on cards/lists/boards. Display
  name = product if short, else the need's first clause, one line. The
  full need appears only on the opportunity detail page.
- Clicking the card opens the opportunity; inside it, a clear company
  section links to the full company page. On the company page, its
  opportunities are a clear list of the same cards. No company data
  disguised as opportunity data, or the reverse.

## Consistency rules

- Same term for the same thing everywhere (section names, buttons,
  statuses). Primary action in one fixed place; destructive actions
  separated and confirmed.
- Semantic colour = same meaning everywhere (success/warning/danger/info
  tokens only, never decoration). One badge/count shape. Tabs carry a
  count circle with the real number inside that tab (same counter
  definition, follows current filters); ordinal numbers (1/2/3) on tabs
  are banned — they mean nothing. Zero shows as a muted 0 circle, never
  hidden, so empty reads as empty. Numbered steps stay only where order
  is the meaning (reply action boxes).
- One date language: plain Arabic relative time with Latin digits
  («قبل 5 دقائق»), labeled absolute dates, Asia/Riyadh. Never English
  relative time inside an Arabic surface.
- Every number has one definition; no competing numbers for the same
  thing on one page; source shown when it matters.
- Empty / loading / error / stopped / scheduled / sent / bounced /
  replied / unsubscribed states: one short phrasing, one next action.
- Plain Saudi Arabic, no filler, no tanween, RTL, AA contrast on actual
  colours, 44px touch targets, visible focus, reduced motion.
- **Name the action, not an internal metaphor.** Owner order 2026-12-30:
  terms and sentences must be human and immediately clear. Say «إيقاف
  الإرسال التلقائي إذا ارتفعت الرسائل المرتدة أو الشكاوى», not «حارس
  الارتداد»; say «الإرسال التلقائي», not «الديسباتشر». A rule that can stop
  work must show, in one place, whether it is on, its current numbers, what
  exactly it stops, every editable value with an example, and the next step.
  No duplicate settings for the same rule in another section.
- **Situation card, human lines (owner 2026-12-31).** Company/opportunity
  status is one card in plain Saudi lines — «الوضع الحين: …» / what
  happened / «وش تسوي: …» / «متى: …» with the full timestamp and the last
  message sent — never label chips («الموعد: … الشرط: …») and never
  internal jargon («التهدئة», «محفّز», «مسار منتهٍ»). Every state
  (awaiting reply, scheduled, replied, meeting, bounced, suppressed,
  closed) follows the same pattern; no-action states say «ما عليك شيء»
  explicitly, and a send button never sits next to «لا ترسل لهم شي جديد».
  Shared component: `src/components/outreach/next-step-card.tsx`.
- **Action affordance (owner 2026-12-31).** Anything that acts must look
  like a button: filled surface, icon + verb label, hover, visible
  keyboard focus, pointer cursor, 44px. A wide outlined banner is never
  an action («سجّل مكالمة صارت» as a full-width outline was unreadable as
  a button); helper text sits outside the button, small. Disclosures
  (details/summary) carry a chevron and focus ring and say they expand;
  information that does nothing must not look clickable. The shared
  `Button` carries cursor + focus ring so no page re-invents it.
- **Platform copy is generic, SaaS-ready (owner 2026-12-31).** iSales is
  the foundation for any company, not only NX: platform strings say
  «خدماتنا/منتجاتنا/شركتنا/فريقنا» («احتياج مؤكد لخدماتنا ومنتجاتنا —
  مثبت», never «احتياج مؤكّد لخدمة NX»). Tenant identity appears only
  where it truly belongs and only from settings: logo/header product
  name (iSales wordmark, no tenant subtitle under it), sender identity
  and signature fields, company profile/legal data, and actual
  campaign/message/landing content the tenant wrote. Ready-made message
  texts take the sender name from signature settings with a generic
  «فريقنا» fallback. A grep-gate test
  (`tests/platform-generic-copy.test.ts`) fails on NX-specific platform
  copy outside the allowlist (logo, comments, NXDOMAIN, public tenant
  pages).
- **Lead terminology (owner 2026-12-31).** iSales targets companies or
  individuals, so generic copy names the target «عميل محتمل» (plural
  «العملاء المحتملون», genitive «العملاء المحتملين») with masculine
  pronouns — «ننتظر رد العميل المحتمل», never «ننتظر رد الشركة». Nav and
  page title are «العملاء المحتملون». «شركة» survives only where the
  record truly is company data (tenant company profile, company size,
  registry/trigger facts, booking visitor company field) or inside
  customer-written campaign/message content and examples. The grep gate
  in `tests/platform-generic-copy.test.ts` enforces the allowlist.
- Elegance from restraint: clear type hierarchy, breathing spacing,
  consistent icon meaning, quiet micro-interactions (hover/press/skeleton),
  no ornament. Distinctiveness = precision and consistency.

## Category benchmark (patterns, not identity copying)

Reference class: HubSpot, Pipedrive, Apollo, Brevo. Where iSales was
heavier before this pass, and the decision taken:

| Surface | Category pattern | iSales before | Decision |
|---|---|---|---|
| Pipeline list | One row = deal, stage + value + next activity, company secondary | Company as title, need sentence, 4–5 badges, English dates | Opportunity card anatomy above; one badge; Arabic dates |
| Companies | Clean table/grid, one row per company, filters inline | Duplicate «latest companies» rail + count badges on buckets + cramped cards | Remove duplicate rail and bucket counters; calm cards |
| Home | «Today» decisions first, few KPIs | Same value repeated 3×, three KPI bands | Decisions first, one KPI strip, no repeated number |
| Filters | Inline toolbar, applies as you type/select | Big card, labels above every field, apply+clear buttons, empty space | Compact toolbar; search + selects in one row |
| Detail pages | Header = entity + stage + primary action; tabs for sections | Mixed entity data, competing actions | Entity header, company section separated, one primary |
| Settings | Grouped sections, quiet forms | Long dense panels | Grouped, one job per section, advanced collapsed |

## SaaS-readiness (future, not built now)

iSales is developed today for the owner's own use, to the highest
competitive standard. Later it becomes multi-tenant subscribable SaaS.
Decisions now that keep that path open: reusable components/patterns
(EntityCard, page header, states), generic product terminology (no
owner/NX-specific stuffing inside the general UX), empty/first-run states
designed as if a new user is entering. Explicitly deferred to the SaaS
phase: multi-tenancy, subscriptions, tenant isolation, billing.

## Page inventory (2026-12-29 pass)

Filled per page during the pass: one job, employee scenarios, what was
deleted/merged/hidden, the one primary action, five-second result.
Screenshots: `~/workspace/isales-qa-shots/ux-page-by-page-2026-12-29/`
(before/after, desktop 1440 + mobile 390, representative demo data).

| Page | One job | Deleted / merged / hidden | Primary action |
|---|---|---|---|
| الرئيسية `/` | وش يحتاج اعتمادي، ووش حالة المنصة؟ | «قيمة فرص 0» headline, all-inbound reply count, no campaign/sending-health truth (2027-01-01) | First urgent decision summary; six خلاصات always visible incl. zero muted |
| الرسائل `/messages` | اعتماد/تعديل/رفض | Lane counters, duplicate campaign banner, delivery chips, per-card filler; health folded | اعتماد (only primary in card) |
| ردود العملاء `/inbox` | أقرأ الرد وأقرر | Intent chip wall folded, classifier-source badges | Numbered action steps (unchanged) |
| المتابعة `/followups` | وش حان ووش بيطلع | 6 stacked sections → priority line, tabs, then contact-needed; counters/KPI boxes removed; diagnostics folded | Priority-line action |
| المهام `/tasks` | أطلب شغل وأتابع تنفيذه | Duplicate «مهام اليوم» list, 6-cell health strip → alert only when needed | اطلب شغل جديد |
| فرص البيع `/opportunities` | اختيار فرصة العمل | Giant filter card → one toolbar; 4–5 badges → one stage badge; score ring, context stuffing | Open opportunity (whole card) |
| Board `/opportunities/board` | تحريك الفرص بين المراحل | Forecast/bookings above board → folded below | Drag / «نقل إلى» |
| صفحة الفرصة | وين وصلت ووش الخطوة الجاية | Badge strip, duplicated score/next-action, 4 stat cards, tab counters | «الخطوة الجاية» box |
| الشركات `/targeting` | إيجاد شركة وفتحها | Duplicate latest-companies rail, bucket counters, channel icon soup, hover-only actions | Open company (whole card) |
| صفحة الشركة | فهم الشركة وفرصها | Gradient hero, stats strip, stage funnel duplicating list, second timeline, empty channel tiles, 6 badges | Next-step box |
| الحملات `/campaigns` | اختيار حملة | Filter counters, triple stat grid, priority badge | حملة جديدة / open campaign |
| صفحة الحملة | حالة الحملة وأدائها | Gradient hero, KPI 6→4, tab/card counters, long explainer folded | تشغيل/إيقاف in header |
| حملة جديدة/تعديل | إعداد بلا لبس | Duplicate save button, English `(companiesPerRun)` label | حفظ |
| الأرقام `/insights` | وش صار ووش الخطوة الجاية | Tab counters, competing win rates/values folded, ARR duplication, mobile/desktop metric mismatch | Open campaign/stage list |
| صفحات العرض | راجع، انشر، شوف العملاء | Description wall, creation form + subscribers folded, 8-item card → 3 meta | Open page leads (whole card) |
| TikTok `/social` | راجع المنشور وانشره | Filter counters, platform+type badges, env-var wall folded | Publish/review post |
| البحث `/search` | ألقى الكيان وأفتحه | Group counters, scope stated ×3 → once, 2-col grid → one column | Open result (whole card) |
| الإعدادات `/settings` | ضبط المنصة قسماً قسماً | 19 overflow tabs → grouped rail (الأساس/الإرسال/التواصل/الربط/النظام), gradient hero, live-queue panel (another page's job), dead setup steps → real links, advanced folded | Section's own save/action |

Expert-found beyond the owner's list (fixed in this pass): filter dropping
stage/awaiting/followup params on search; «إجمالي الفرص» showing filtered
total under the same name; hover-only opportunity link in campaign
contacts (dead on touch/keyboard); mobile campaign card with different
metrics than desktop; dead setup steps in settings; live-queue panel
burying settings; duplicate «مهام اليوم» list on tasks; English relative
time and Arabic-Indic digits mixed into an Arabic UI; agent-product name
in owner copy; raw English statuses and full need sentence in search
results; search links landing on generic lists instead of the entity.
Decision noted: company delete removed from the companies list, kept on
the company page (destructive action separated).

## Owner visual verdict corrections (2026-12-29, after deploy)

- Home = today's decisions only. «أهم الفرص», «ملخص اليوم», «اطلب شغل»
  and folded analytics were removed from home entirely (each has its own
  page); home ends after decisions + pipeline value + 7-day strip.
- Cards must be horizontally balanced in RTL: no dead empty half with
  content hugging the start edge. Data sits in fixed aligned columns so
  lists read like a calm table; mobile stacks.
- Message card: company, subject, one status, one labeled date, «اعتماد»
  primary, other actions secondary/menu. «إرسال الآن» never competes
  visually with approval.
- Sidebar icons: clear-meaning Lucide set, one size/weight; counters are
  readable badges beside the label, not dots on the icon. Topbar: search,
  notifications, one account menu (email/theme/sign-out).


## تبويبات صفحة الرسائل (مالك 2026-12-31)
أربعة تابات بس: «بتطلع لحالها» / «تحتاج قرارك» / «ما انكتبت للحين» /
«طلعت» (و«ما وصلت» فلتر داخل طلعت، مو تاب). تاب القرار للي يحتاج قرار
المالك فعلاً بس؛ شغل النظام الآلي ما يظهر فيه ولا يسمى باسمه. كل بطاقة
تقول سبب وجودها وموعدها، وكل تاب له عدّاد من تعريف واحد.

- دورة حياة الحملة (2026-12-31): الأرشفة هي الافتراضي لإنهاء حملة،
  والحذف عبر معالج يبين الأثر بالأرقام قبل التأكيد، والافتراضي الآمن
  يحفظ الشركات موسومة بمصدرها والفرص مؤرشفة بسببها والسجل وقائمة
  المنع. الحذف النهائي للشركات والفرص اختيار صريح وممنوع مع وجود
  ردود أو اجتماعات. المؤرشف مخفي افتراضياً ويظهر بفلتر صريح.

## الإعدادات (مالك 2026-12-31)
- مستوى تنقل واحد: قائمة الإعدادات الجانبية بس، بدون تابات داخلية تكررها؛ أقسام القسم الواحد مكدسة بعناوين بشرية وشرح وش يغذي كل قسم.
- نصوص الإعدادات عامة: «وش نبيع ولمن»، «خدماتنا ومنتجاتنا» — هوية الشركة من حقول ملف الشركة، مو مكتوبة في نصوص المنصة.
- «تعليمات واردة» (معالج التطوير الذكي، مالك 2027-01-01) قسم مستقل بارز في القائمة الجانبية بشارة عدد ما ينتظر قرار المالك، مو داخل الإعدادات لأنها تعليمات واردة لا إعدادات؛ الإعدادات فيها رابط بس. الصفحة صندوق وارد: مقترحة بمصدرها وتاريخها وثقة المقترح وأزرار اعتماد/رفض/تعديل، وحالة فارغة «لا يوجد تعليمات تحتاج قرارك حالياً» + «في حال وصول مقترحات وتعليمات تحسين جديدة ستظهر هنا». تحتها «تعليمات معتمدة» مع شرح وين تروح (قواعد الرسائل والإرسال + سياق عمل الذكاء) وتعديلها وإلغاء اعتمادها من نفس الصفحة.
- قسم قوالب الرسائل المرجعية محذوف من الواجهة (مالك 2027-01-01، البيانات خاملة بلا حذف)؛ قوالب الإرسال الفعلية خطوات الرحلة داخل الحملة.

## جاهزية SaaS ذاتية الخدمة (مالك 2026-12-31)
- المنصة تشتغل كاملة من داخلها: إطلاق الحملات والإعدادات والتشغيل من
  الواجهة، وMCP طبقة قوة اختيارية من أي مزود ذكاء اصطناعي، مو شرط.
- إطلاق الحملة بمعالج موجه خمس خطوات: وش تبيع ولمن، من نستهدف،
  الرسالة والرحلة، حدود الإرسال والاعتماد، مراجعة وإطلاق. المسودة
  تنحفظ تلقائياً، والحملة تنشأ موقوفة، والإطلاق بتأكيد صريح يعرض
  الحدود والوقت وطريقة الاعتماد.
- قائمة إعداد أول في الرئيسية من حالة حقيقية، كل خطوة لمكانها بالضبط،
  قابلة للإخفاء وتختفي عند الاكتمال.
- كل قسم إعدادات يبين مكتمل/ناقص/اختياري، والناقص يقول وش الناقص
  وليش يهم وينكمل من نفس القسم.
- نصوص المنصة عامة white-label: هوية الشركة من الإعدادات بس، و«عميل
  محتمل» مصطلح الاستهداف، وربط الذكاء الاصطناعي (MCP) محايد للمزود.


## رحلة الرسالة وسهولة الإطلاق (2026-12-31)
- معالج الحملة يسأل أولاً: رسالة وحدة أو سلسلة متابعة (الموصى بها)،
  بخط رحلة بصري وخطوات قابلة للتحرير وشرط إيقاف معلن. الاختيار ينحفظ
  في رحلة الحملة فعلياً، ومراجعة الإطلاق تلخصه بعدد الخطوات.
- كتابة الرسالة بالذكاء داخل المنصة: مشكلة العميل المحتمل أولاً من دليل
  مؤكد بمصدره وتاريخه، ألم واحد، حل بسطرين بلغة النتيجة، سؤال سهل.
  غياب الدليل يقال صراحة ولا يخترع. المستخدم يختار النبرة والهدف ويعتمد
  عينة، والمنصة تولد نسخة كل عميل وقت الاعتماد. بدون مزود مربوط الحالة
  معلنة ولا توليد وهمي.
- إعداد نطاق الإرسال موجه بخطوات مرقمة ونسخ وتحقق فعلي لكل سجل.
- استيراد العملاء يعاين ويفحص التكرار والمنع قبل أي استيراد.
- تلميحات «وش هذا؟» سياقية بجملة بشرية وحدة، باللمس لا بالتمرير بس.

## كتالوج الخدمات وإطلاق الحملة (مالك 2026-12-31)
- لا كتالوج «خدماتنا ومنتجاتنا» في الإعدادات أصلاً (حذف بقرار المالك):
  كل حملة تحدد «وش تبيع في هذي الحملة؟» داخل معالجها، وهو مصدر العرض
  للمنصة والذكاء. الأعمدة القديمة خاملة بدون حذف بيانات.
- «كيف نشتغل» حقول مرتبة مرقمة: تعليمات عامة، كيف نختار العميل المحتمل،
  وش الممنوع، نبرة الكلام — كل حقل غرضه بسطر ومثال، ولا صناديق تعليمات
  مكررة مع قواعد الرسائل والإرسال أو حدود الإرسال.
- إطلاق الحملة واضح من أول نظرة: زر أساسي «أطلق حملة جديدة»، شرح ثلاث
  سطور في أول المعالج، ترويسة «الخطوة X من 5» بنتيجة كل خطوة، ملخص
  المراجعة بجملة بشرية وحدة، وخيار «جرّب بلا إرسال» مسودة موقوفة فقط.
- قوالب «ما انكتبت للحين» لها عداد توليد أنيق لكل بطاقة وعداد تاب للأقرب،
  نصه «سيتم توليد المحتوى خلال»، وموعد التوليد حقيقي: قبل موعد الخطوة
  بـ12 ساعة يولد الموزع المحتوى بمزود الذكاء عبر بوابة التدقيق، أو ينشئ
  مهمة منفذ ظاهرة إذا ما فيه مزود. البطاقة تبين موعدي التوليد والخطوة
  بالتوقيت الكامل.

## عدادات المهام (مالك 2026-12-31)
- شارة «قائمة المهام» (تحت «المتابعة والمواعيد» في شغل اليوم) في القائمة = مهام تحتاج إجراء (معلقة + فاشلة) بس؛ قيد التنفيذ وخلصت ما تنفخها.
- كل تاب مهام جنبه دائرة عدد مثل تابات الرسائل، والصفر باهت والفاشلة حمراء إذا فيها عدد.
- تعريف واحد في `src/lib/task-lanes.ts` للشارة والتابات والفلاتر، والتابات متبادلة الاستبعاد ومجموعها = الكل.
- تابات المتابعة (كل اللي بيطلع/إعادة الاستهداف/المواعيد) جنبها دوائر عدد من نفس عدّادات الصفحة، والصفر باهت.
- شرح الأرقام بلغة بشرية: عنوان واضح، جملة وحدة بمثال عددي، ووسم «الفترة: وضع الفرص الحين/من أول ما بديت/لين اليوم» — بدون مصطلحات مثل pipeline.
- صفحات العرض بمنشئ أقسام (عنوان رئيسي/مميزات/زر إجراء/نموذج)، لكل صفحة رابط تتبع UTM وزر نسخ وزر فتح في نافذة جديدة، وعدادات زيارات ونقرات وإرسال نموذج.

## صفحة العميل المحتمل (مالك 2026-12-31)
- تابات الصفحة (فرص العميل المحتمل/الرسائل/الإرسال الآلي) جنب كل وحدة دائرة عدد متطابقة مع محتواها، والصفر باهت.
- سجل الرسائل: شريط حالة لكل رسالة صادرة أُرسلت ← وصلت ← فُتحت ← نُقر الرابط ← ردّ، المراحل المتحققة مضيئة بتوقيتها الكامل، والارتداد/الشكوى/إلغاء الاشتراك نهاية موسومة، وما لم يطلع يسمى بصدق.
- تحليل الذكاء الاصطناعي موجه لنا نحن لا للعميل: وضع العميل المحتمل / الفرصة اللي نقدمها له / الأدلة المؤكدة بمصدرها وتاريخها / وش الخطوة الجاية. النص القديم بصيغة مخاطبة العميل يعرض كما هو بوسم صادق، ولا يعاد صياغته حقائق مخترعة.

- قنوات التواصل أيقونات واضحة دايماً (بريد/واتساب/هاتف/موقع)، مو كلمات: لون موحد واحد بلون المنصة، أيقونات خطية أنيقة ~18px داخل شريحة محايدة 32px، مو دوائر كبيرة متعددة الألوان (تصحيح مالك 2026-12-31). الموجودة بلون المنصة وقابلة للضغط بدون فتح البطاقة، والغايبة رمادية باهتة بخط مائل وتلميح «ما فيه …»، وهدف اللمس 44px بالحشوة. مكوّن واحد في قائمة العملاء المحتملين وبطاقات الفرص وترويسة صفحة العميل المحتمل.

## الفلاتر والتسميات (مالك 2026-12-31)
- الفلاتر تطبق فوراً عند التغيير في كل المنصة، بدون زر «تطبيق»: القوائم وخانات الاختيار عند التغيير، ونص البحث بعد تأخير قصير (400ms) أثناء الكتابة، وEnter يطبق فوراً. باراميترات الرابط تتحدث في مكانها بدون فقدان موضع التمرير، والترقيم يرجع للأولى، والقائمة والعدادات تتحدث من الخادم، وحالة تحميل خفيفة «يحدّث…». مكوّن واحد `AutoFilterForm` لكل أشرطة الفلاتر (العملاء المحتملون/الفرص/الردود/صفحات العرض/العملاء السخنين/بحث الرسائل).
- القطاعات رئيسية موحدة (`src/lib/taxonomy.ts`) ومن ضمنها «أخرى» أخيراً: القطاع نشاط خام يجمع تحت قطاع رئيسي (وساطة عقارية ← عقارات)، قائمة منسدلة بسيطة «كل القطاعات» بعدد جنب كل قطاع وبدون بحث داخلها (مالك 2026-12-31). التوحيد عند الإدخال في كل مسارات الكتابة والخام محفوظ في `sectorRaw`، وترحيل آمن قابل للتكرار بمعاينة ثم تنفيذ. المدن لا توحد: قيمها كما هي مخزنة، وقائمتها منسدلة أنيقة فيها بحث أعلى اللوحة وعدد جنب كل مدينة والزر يبين المختارة أو «كل المدن». إدارة المدن والقطاعات من الإعدادات لكل مستأجر مهمة SaaS في `docs/TASKS.md`.
- عمود قائمة العملاء المحتملين اسمه «الحملة» لأنه يعرض اسم حملة المصدر، والاسم الكامل في التلميح والقص بصري فقط؛ وفلتره «كل الحملات».


## Typography and filter bars (owner 2026-12-31)

- SaaS type scale only: secondary >= 13px, body/UI >= 14px,
  reading 15px, headings 17/19/22/26, inputs 14–16px. No
  9–12px labels anywhere.
- Filter bars: one row preferred, two rows maximum on desktop;
  search + primary filters first, secondary under
  «فلاتر إضافية». Selects have stable fixed widths — a chosen
  value never resizes or flashes outside its field while results
  refresh (`AutoFilterForm` value snapshot).

- رد العميل يوقف المتابعة آلياً، ويظهر ستيكر واحد موحّد «وقفت المتابعة
  آلياً — رد العميل» أينما ظهر العميل (بطاقة الفرصة ورأسها، ملف العميل
  المحتمل ورسائله، بطاقات الرسائل المرسلة، وارد الردود، الساخنين)،
  ويحل محل زر «إيقاف الإرسال». مراحل شريط الإرسال القادمة تُشطب وتُسمى
  «لن تُرسل — رد العميل» ولا تبدو معلّقة أو مجدولة. من ردّ لا يظهر في
  «كل اللي بيطلع» ولا «إعادة الاستهداف» ولا عدّادات «المواعيد»؛
  التواصل الجاي قرار المالك اليدوي. مقام المسار واحد = الخطوات
  المخططة، وتسمية المرحلة واحدة في النقاط والشارة («رد وارد»).

- قائمة المهام: الأحدث أولاً افتراضياً؛ كرت مهمة كامل؛ «وش تنفذ فعلاً» أحداث مجمعة بعدد ووقت، ونبضات المجدول سطر صحة واحد. ردود العملاء: كروت وارد أولاً، والتفاصيل خلف ضغطة الكرت مع رجوع للقائمة. أعلى الوارد مسار CRM بمراحل الفرصة وعدّاداتها، والضغط على مرحلة يفرز كروتها؛ كل كرت يعرض المرحلة والتصنيف والمعالجة شارات منفصلة، ونقل المرحلة من الكرت ينعكس على المسار والعدّادات وصفحة الفرصة. التصنيف فلتر، مو مرحلة.
