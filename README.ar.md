# NX Targeting Intelligence

منصة داخلية لشركة **NX Solutions** — مركز قيادة ومتابعة لقسم الاستهداف والتسويق وتطوير الأعمال.
العقل هو **Claude Cowork** (عبر Remote MCP)، والمنصة هي الذاكرة والأدوات ومركز القيادة.

> فلسفة المشروع: كل ما يستطيع Claude تنفيذه من بحث وتحليل وكتابة لا يُبنى له محرك داخلي. البرمجة
> التقليدية تتكفّل بالحفظ والتحقق والصلاحيات والإحصائيات وتنفيذ الإجراءات. لا Claude API، لا n8n،
> لا CRM تقليدي، لا محرك وكلاء داخلي.

## المكوّنات
- **Next.js + TypeScript** (App Router) — واجهة عربية RTL، خط Tajawal، Dark/Light.
- **PostgreSQL + Prisma** — قاعدة بيانات واحدة.
- **Tailwind + shadcn/ui + Lucide** — تصميم Minimal مستوحى من Linear/Attio.
- **MCP (Remote, Streamable HTTP)** على `/api/mcp` — أدوات محدودة وواضحة لـ Claude.
- **Resend** — المراسلات، مع EmailProvider abstraction لتغيير المزود لاحقاً.
- **Docker Compose** — خدمتان فقط: `app` و `db`.

## الأقسام الستة
مركز القيادة · الاستهداف (شركات + فرص + رادار السوق) · الحملات · المراسلات · المهام وسجل العمليات · الإعدادات والمعرفة.

---

## التشغيل المحلي (بدون Docker)

المتطلبات: Node 20، وPostgreSQL يعمل محلياً.

```bash
cp .env.example .env     # عدّل القيم (DATABASE_URL, ADMIN_*, AUTH_SECRET, MCP_TOKEN)
npm install
npm run prisma:migrate -- --name init   # ينشئ الجداول ومجلد prisma/migrations
npm run db:seed                          # إعدادات أساسية + حملة مثال
npm run dev                              # http://localhost:3000
```

ولّد الأسرار:

```bash
openssl rand -base64 48   # AUTH_SECRET
openssl rand -hex 32      # MCP_TOKEN
```

## التشغيل عبر Docker Compose

قاعدة البيانات تعمل تلقائياً مع التطبيق على Persistent Volume، ومنفذها **غير مكشوف** للإنترنت.
يُنفّذ تحديث المخطط تلقائياً عند الإقلاع (migrations إن وُجدت، وإلا `db push`)، ثم بذرة الإعدادات.

```bash
cp .env.example .env      # عبّئ POSTGRES_PASSWORD, AUTH_SECRET, ADMIN_*, MCP_TOKEN, (اختياري) RESEND_*
docker compose up -d --build
```

- التطبيق: `http://localhost:3000`
- فحص الصحة: `GET /api/health`
- البيانات تبقى بعد `docker compose restart` أو إعادة البناء (Volume: `nx_pgdata`).

> للنشر الإنتاجي الموصى به: أضف هجرة حقيقية (`prisma migrate dev --name init`) والتزمها في Git
> ليعمل `migrate deploy` بشكل مُتحكَّم بالإصدارات بدل `db push`.

## النشر على Coolify (VPS)

1. اربط مستودع GitHub في Coolify واختر **Docker Compose**.
2. اضبط متغيّرات البيئة من `.env.example` في Coolify (لا تلتزم `.env`).
3. النطاق: `isales.nx.sa` → اضبطه على خدمة **`app`** (منفذ 3000؛ Coolify يتولى TLS).
   ملاحظة: `docker-compose.yml` يستخدم `expose` لا `ports`، وبروكسي Coolify يوجّه النطاق داخلياً.
4. خدمة `db` داخلية فقط — لا تنشر منفذها.
5. أعد النشر عند كل Push؛ الهجرات/المزامنة تُنفّذ تلقائياً عند الإقلاع.

## ربط Claude Cowork (Remote MCP)

أضف Custom Connector في Claude. موصّلات Claude تحاول OAuth تلقائياً، لذا الطريقة
الموصى بها هي **الرمز داخل الرابط** (بلا Header وبلا OAuth):

- **URL**: `https://isales.nx.sa/api/mcp/<MCP_TOKEN>`

يتحقق الخادم من الرمز من المسار، ويعيد `404` لمسارات `/.well-known/*` و`403` بلا
`WWW-Authenticate` للرمز الخاطئ، فلا يبدأ Claude أي تسجيل OAuth. تعامل مع الرابط
كسرّ (الرمز جزء منه). طريقة الـ Header (`Authorization: Bearer <MCP_TOKEN>` على
`/api/mcp`) تبقى متاحة لـ MCP Inspector وcurl.

ثم ضع محتوى مجلد `cowork/` كـ Skill لـ Claude:
`SKILL.md` (التعليمات العامة) و`research-task.md` / `marketing-task.md` / `followup-task.md`.
المهام المجدولة تُدار من اشتراك Claude نفسه — **لا يوجد جدولة داخل التطبيق**.

### اختبار MCP بـ MCP Inspector

```bash
npx @modelcontextprotocol/inspector
# Transport: Streamable HTTP
# URL: http://localhost:3000/api/mcp
# Header: Authorization: Bearer <MCP_TOKEN>
```
جرّب `get_workspace_context` ثم `upsert_company` ثم `upsert_opportunity`.

## إعداد Resend

- `RESEND_API_KEY` و`RESEND_FROM` لتفعيل الإرسال (بدونها: المسودات والاعتماد تعمل، الإرسال معطّل).
- Webhook التسليم → `https://isales.nx.sa/api/webhooks/resend` مع `RESEND_WEBHOOK_SECRET` (توقيع Svix).
- للبريد الوارد: فعّل Resend Inbound ووجّهه إلى نفس الـ Webhook.

## أدوات MCP (ملخص)
`get_workspace_context`, `get_active_campaigns`, `get_campaign_details`, `get_performance_summary`,
`search_companies`, `get_company_details`, `upsert_company`, `update_company_contact_data`,
`get_companies_with_missing_data`, `upsert_contact`, `get_company_contacts`,
`list_opportunities`, `upsert_opportunity`, `update_opportunity`, `get_pending_followups`,
`get_pending_tasks`, `claim_task`, `complete_task`, `fail_task`,
`create_email_draft`, `get_email_eligibility`, `approve_email`, `send_approved_email`,
`get_email_history`, `get_inbound_emails`, `publish_briefing`, `save_business_learning`.

## ضوابط السلامة
- لا وصول مباشر لقاعدة البيانات من Claude — أدوات MCP فقط، بنفس Business Logic للواجهة.
- الإرسال يتطلب اعتماداً + أهلية مستلم + ضمن الحدود؛ مع Idempotency Key وSuppression List.
- لا يمكن تجاوز ضوابط الإرسال عبر MCP (الاعتماد عبر MCP مسموح فقط في وضع RestrictedAutoSend).
- كل عمليات MCP والواجهة تُسجَّل في `OperationLog`.
- التحقق من توقيع Webhook (Svix) قبل أي معالجة.

## الفحوصات

```bash
npm run typecheck     # فحص الأنواع
npm run build         # بناء إنتاجي (يشمل prisma generate)
```

## ما لم يُبنَ (عمداً)
Multi-tenancy، فوترة، إدارة مستخدمين معقدة، Microservices، Redis، Message Queues،
Vector DB/RAG، محرك وكلاء، محادثة AI داخل المنصة، محرك Workflow، مولّد PDF.
