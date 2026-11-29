# مهمة: البحث والاستهداف

الهدف: اكتشاف شركات مؤهلة وتسجيل فرص بأدلة واضحة، وفق معايير الحملة.

## الخطوات
1. اقرأ السياق: `get_workspace_context` ثم `get_campaign_details` للحملة المعنية.
2. حدّد عدد الشركات لهذه الجولة = الأقل بين `companiesPerRun` و `maxCompaniesPerRun`.
3. ابحث في المصادر المفضلة للحملة فقط (مواقع رسمية، لينكدإن، أخبار تجارية). لا تخترع بيانات.
4. لكل شركة واعدة:
   - `search_companies` للتأكد أنها غير مسجّلة (منع التكرار).
   - `upsert_company` بالبيانات المتاحة + `fitRating` + `claudeAnalysis` + `dataSources` (نص، رابط، تاريخ).
   - إن توفّرت جهات اتصال: `upsert_contact` مع ضبط أهلية كل قناة (ابدأ بـ Unknown ما لم تتأكد).
5. إذا تجاوزت الشركة `minQualification`، سجّل فرصة عبر `upsert_opportunity`:
   - `need`, `targetingReason`, `evidence[]`, `qualificationScore`, `confidence`,
     `product`, `outreachStrategy`, `priority`, `status: "Qualified"`.
6. اربط الشركات والفرص بالحملة عبر `campaignId`.

## ملاحظات
- التأهيل لا يعني أهلية التواصل. لا تضع بريداً كـ Eligible دون أساس.
- سجّل مصدر كل معلومة. القيمة التجارية التقديرية اختيارية — اتركها فارغة إن لم تتوفر.
