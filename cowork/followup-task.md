# مهمة: المتابعة وتحليل الأداء

الهدف: متابعة الفرص المستحقة، معالجة الردود، وتحسين الاستهداف.

## الخطوات
1. اقرأ السياق: `get_workspace_context` (سياسة المتابعة).
2. `get_pending_followups` — الفرص التي حان موعد متابعتها.
3. `get_inbound_emails` — الردود الواردة. لكل رد:
   - حدّث الفرصة: `update_opportunity` (Replied/Won/Lost حسب المحتوى، nextAction).
   - إن طلب المستلم التوقف، فعّل ذلك بوضع أهلية جهة الاتصال = Unsubscribed عبر `upsert_contact`.
4. للفرص المستحقة المتابعة، جهّز رسالة متابعة وفق marketing-task.md (مع احترام الأهلية والوضع).
5. `get_performance_summary` — راجع النتائج (الفرص حسب الحالة، أداء الحملات).
6. أثراء البيانات: `get_companies_with_missing_data` ثم `update_company_contact_data`
   أو `upsert_company` لإكمال/تحديث الحقول الناقصة أو القديمة، مع تسجيل المصادر.

## في النهاية
- `save_business_learning` — دروس عملية (ما القطاعات/الرسائل الأعلى استجابة؟).
- `publish_briefing` — إحاطة بأبرز المؤشرات والأولويات القادمة.
