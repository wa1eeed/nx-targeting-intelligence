# مهمة: التسويق وإعداد المراسلات

الهدف: إعداد رسائل مخصصة للفرص المؤهلة، ضمن ضوابط الأهلية والاعتماد.

## الخطوات
1. اقرأ السياق: `get_workspace_context` (خدمات NX وأسعارها وسياسة التسويق).
2. اجلب الفرص المناسبة: `list_opportunities` (status=Qualified، حسب الحملة/الأولوية).
3. لكل فرصة قبل أي إعداد: `get_email_eligibility` للمستلم.
   - إن لم يكن مؤهلاً (قائمة منع، إلغاء اشتراك، حملة متوقفة/بحث فقط، تجاوز الحد) — لا تُعد رسالة.
4. أعدّ محتوى مخصصاً وفق نشاط الشركة واحتياجها ونتائج التحليل وخدمات NX وأسعارها المعتمدة.
5. `create_email_draft` مع: `toEmail`, `subject`, `body` (HTML), `language`,
   `companyId`, `opportunityId`, `campaignId`, `targetingReason`.
6. الإرسال:
   - وضع `ManualApproval` أو `ResearchOnly`: **لا ترسل ولا تعتمد**. اترك المسودة للمراجعة البشرية.
   - وضع `RestrictedAutoSend` فقط: يمكنك `approve_email` ثم `send_approved_email`
     (مع `idempotencyKey`)، ضمن الحد اليومي ونافذة الإرسال.
7. حدّث حالة الفرصة: `update_opportunity` (status=Contacted، nextAction، followupAt).

## ملاحظات
- لا ترسل إلى عناوين مستخرجة من الإنترنت دون أساس أهلية.
- اكتب بلغة مهنية موجزة. لا تَعِد بما يخالف الأسعار/المزايا المعتمدة.
