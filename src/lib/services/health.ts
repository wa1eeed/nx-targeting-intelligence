import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { getSettings } from "./settings";
import { getTiktokStatus } from "./tiktok";
import { r2Configured, r2MissingKeys, r2HealthCheck } from "@/lib/storage/r2";
import { getSchedulerHeartbeat } from "./journey";

/**
 * Wave 5 readiness/health panel data. Every item is a REAL check (a query, an
 * API call, a heartbeat timestamp), never just "env var present". Each item
 * says ok / missing / failed plus «وش تسوي؟» — the owner's next action.
 */
export type HealthState = "ok" | "missing" | "failed";
export type HealthItem = {
  key: string;
  label: string;
  state: HealthState;
  detail: string;
  action: string;
  href?: string;
};

const ago = (d: Date | null | undefined) => {
  if (!d) return "أبداً";
  const mins = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (mins < 1) return "الآن";
  if (mins < 60) return `قبل ${mins} دقيقة`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `قبل ${hrs} ساعة`;
  return `قبل ${Math.floor(hrs / 24)} يوم`;
};

async function fetchResendDomains(): Promise<{ ok: boolean; domains: { name: string; status: string }[]; error?: string }> {
  if (!env.resendApiKey) return { ok: false, domains: [], error: "no_key" };
  try {
    const res = await fetch("https://api.resend.com/domains", {
      headers: { Authorization: `Bearer ${env.resendApiKey}` },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, domains: [], error: `http_${res.status}` };
    const json: any = await res.json().catch(() => ({}));
    const domains = (json?.data ?? []).map((d: any) => ({ name: String(d.name ?? ""), status: String(d.status ?? "") }));
    return { ok: true, domains };
  } catch (e: any) {
    return { ok: false, domains: [], error: e?.name === "TimeoutError" ? "timeout" : "network" };
  }
}

const domainOf = (addr: string) => {
  const m = addr.match(/@([A-Za-z0-9.-]+)/);
  return m ? m[1].toLowerCase() : "";
};

export async function getReadiness(): Promise<{ items: HealthItem[]; checkedAt: Date }> {
  const checkedAt = new Date();
  const settings = await getSettings().catch(() => null);
  const rs = ((settings as any)?.resendSettings ?? {}) as Record<string, string>;
  const effectiveFrom = env.resendFrom || rs.from || "";
  const sendingDomain = (rs.sendingDomain || domainOf(effectiveFrom) || "").toLowerCase();
  const replyDomain = (rs.replyDomain || "").toLowerCase();

  const [db, resend, lastWebhook, lastInbound, heartbeatAt, lastMcp, tiktok, r2] = await Promise.all([
    (async () => {
      const t0 = Date.now();
      try {
        await prisma.$queryRaw`SELECT 1`;
        return { ok: true, ms: Date.now() - t0 };
      } catch {
        return { ok: false, ms: Date.now() - t0 };
      }
    })(),
    fetchResendDomains(),
    prisma.operationLog.findFirst({ where: { tool: "webhook.resend" }, orderBy: { createdAt: "desc" } }).catch(() => null),
    prisma.emailMessage.findFirst({ where: { direction: "Inbound" }, orderBy: { createdAt: "desc" }, select: { createdAt: true, receivedAt: true } }).catch(() => null),
    getSchedulerHeartbeat().catch(() => null),
    prisma.operationLog.findFirst({ where: { source: "mcp" }, orderBy: { createdAt: "desc" }, select: { createdAt: true, tool: true } }).catch(() => null),
    getTiktokStatus().catch(() => null),
    r2Configured() ? r2HealthCheck().catch(() => ({ ok: false, error: "network" })) : Promise.resolve({ ok: false, error: "not_configured" }),
  ]);

  const verified = resend.domains.filter((d: any) => d.status === "verified").map((d: any) => String(d.name).toLowerCase());
  const fromDomain = domainOf(effectiveFrom);
  const heartbeatAgeMin = heartbeatAt ? (Date.now() - new Date(heartbeatAt).getTime()) / 60000 : null;

  const items: HealthItem[] = [
    {
      key: "db", label: "قاعدة البيانات",
      state: db.ok ? "ok" : "failed",
      detail: db.ok ? `استعلام حي نجح (${db.ms}ms)` : "الاستعلام الحي فشل",
      action: db.ok ? "لا شيء — سليمة." : "تحقق من خدمة قاعدة البيانات في Coolify ثم أعد الفحص.",
    },
    {
      key: "resend", label: "Resend (مفتاح API)",
      state: !env.resendApiKey ? "missing" : resend.ok ? "ok" : "failed",
      detail: !env.resendApiKey ? "RESEND_API_KEY غير مضبوط" : resend.ok ? `المفتاح يعمل — ${resend.domains.length} نطاق في الحساب` : `استدعاء Resend فشل (${resend.error})`,
      action: !env.resendApiKey ? "أضف RESEND_API_KEY في بيئة الخادم." : resend.ok ? "لا شيء — المفتاح مقبول." : "تحقق أن المفتاح صحيح وغير ملغي في Resend، ثم أعد الفحص.",
      href: "/settings#sending",
    },
    {
      key: "domain", label: "نطاق الإرسال الموثّق",
      state: !sendingDomain ? "missing" : !resend.ok ? "failed" : verified.includes(sendingDomain) ? "ok" : "failed",
      detail: !sendingDomain ? "لا نطاق إرسال مضبوط" : verified.includes(sendingDomain) ? `${sendingDomain} موثّق في Resend` : `${sendingDomain} غير موثّق (الموثّقة: ${verified.join("، ") || "لا شيء"})`,
      action: verified.includes(sendingDomain) ? "لا شيء — النطاق موثّق." : "وثّق النطاق في Resend (سجلات SPF/DKIM) أو صحّح نطاق الإرسال في الإعدادات.",
      href: "/settings#sending",
    },
    {
      key: "from", label: "عنوان From يطابق النطاق الموثّق",
      state: !effectiveFrom ? "missing" : verified.includes(fromDomain) ? "ok" : "failed",
      detail: !effectiveFrom ? "لا عنوان From مضبوط" : `${effectiveFrom} — نطاقه ${fromDomain || "؟"} ${verified.includes(fromDomain) ? "موثّق" : "غير موثّق"}`,
      action: verified.includes(fromDomain) ? "لا شيء — From على نطاق موثّق." : "غيّر From إلى عنوان على النطاق الموثّق، وإلا رفض Resend الإرسال أو ذهب للسبام.",
      href: "/settings#sending",
    },
    {
      key: "webhook", label: "Webhook التسليم (Resend)",
      state: !env.resendWebhookSecret ? "missing" : lastWebhook?.status === "error" ? "failed" : lastWebhook ? "ok" : "missing",
      detail: !env.resendWebhookSecret
        ? "RESEND_WEBHOOK_SECRET غير مضبوط — الأحداث غير موقّعة التحقق"
        : lastWebhook
          ? `آخر حدث ${ago(lastWebhook.createdAt)} (${lastWebhook.summary})`
          : "السر مضبوط لكن لم يصل أي حدث بعد",
      action: !env.resendWebhookSecret
        ? "أضف سر الـWebhook من Resend إلى البيئة ووجّهه إلى /api/webhooks/resend."
        : lastWebhook?.status === "error"
          ? "آخر حدث فشل — تحقق أن السر يطابق Resend وأن الرابط صحيح."
          : lastWebhook
            ? "لا شيء — الأحداث تصل."
            : "أرسل رسالة اختبار وتأكد أن حدث التسليم يصل هنا.",
      href: "/settings#sending",
    },
    {
      key: "lastEvent", label: "آخر حدث Webhook",
      state: lastWebhook ? "ok" : "missing",
      detail: lastWebhook ? `${ago(lastWebhook.createdAt)} — ${lastWebhook.summary}` : "لا أحداث مسجلة إطلاقاً",
      action: lastWebhook ? "لا شيء." : "بدون أحداث لن تعرف التسليم/الفتح/الارتداد — فعّل الـWebhook أعلاه.",
    },
    {
      key: "inbound", label: "استقبال الردود (Inbound)",
      state: lastInbound ? "ok" : "missing",
      detail: lastInbound
        ? `آخر رد وارد ${ago(lastInbound.receivedAt ?? lastInbound.createdAt)}`
        : replyDomain
          ? `نطاق الرد ${replyDomain} مضبوط لكن لم يصل رد بعد`
          : "لا نطاق رد مضبوط ولم يصل أي رد",
      action: lastInbound
        ? "لا شيء — الردود تصل."
        : "اضبط نطاق الرد (MX في Resend) ثم أرسل لنفسك رسالة اختبار وردّ عليها للتأكد.",
      href: "/settings#sending",
    },
    {
      key: "scheduler", label: "نبضة المجدول الداخلي",
      state: heartbeatAgeMin === null ? "missing" : heartbeatAgeMin <= 10 ? "ok" : "failed",
      detail: heartbeatAgeMin === null ? "لا نبضة مسجلة — العامل لم يعمل بعد" : `آخر نبضة ${ago(heartbeatAt)}`,
      action: heartbeatAgeMin !== null && heartbeatAgeMin <= 10
        ? "لا شيء — المجدول حي."
        : "تحقق أن عامل الجدولة (cron كل دقيقة) يعمل في Coolify — بدونه لا تُرسل المتابعات.",
    },
    {
      key: "mcp", label: "ربط الذكاء الاصطناعي (MCP)",
      state: !env.mcpToken ? "missing" : lastMcp ? "ok" : "missing",
      detail: !env.mcpToken ? "MCP_TOKEN غير مضبوط" : lastMcp ? `آخر نشاط ${ago(lastMcp.createdAt)} (${lastMcp.tool})` : "الرمز مضبوط لكن Claude لم يستخدمه بعد",
      action: !env.mcpToken
        ? "اضبط MCP_TOKEN في البيئة ثم أضف رابط الموصّل في Claude."
        : lastMcp
          ? "لا شيء — Claude متصل ونشط."
          : "أضف رابط الموصّل في Claude (الإعدادات ← ربط الذكاء الاصطناعي) وجرّب أداة.",
      href: "/settings#connect",
    },
    {
      key: "r2", label: "تخزين R2",
      state: !r2Configured() ? "missing" : r2.ok ? "ok" : "failed",
      detail: !r2Configured() ? `ينقص: ${r2MissingKeys().join("، ")}` : r2.ok ? "فحص الحاوية (HeadBucket) نجح" : `فحص الحاوية فشل (${(r2 as any).error ?? "؟"})`,
      action: r2.ok ? "لا شيء — التخزين يعمل." : "أكمل مفاتيح R2 في البيئة أو صحّح صلاحيات المفتاح على الحاوية.",
      href: "/settings#storage",
    },
    {
      key: "tiktok", label: "TikTok",
      state: !tiktok?.configured ? "missing" : tiktok.connected ? "ok" : "missing",
      detail: !tiktok?.configured ? "تطبيق TikTok ما انضبط للحين (مفاتيح المطور)" : tiktok.connected ? `مربوط: ${tiktok.nickname || "حساب"}` : "التطبيق مهيأ لكن الحساب غير مربوط",
      action: tiktok?.connected ? "لا شيء — الحساب مربوط." : "اربط الحساب من صفحة السوشيال عند الحاجة للنشر.",
      href: "/settings",
    },
  ];
  return { items, checkedAt };
}

export async function getMcpLastActivity() {
  const last = await prisma.operationLog.findFirst({
    where: { source: "mcp" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, tool: true, status: true },
  }).catch(() => null);
  const guardLog = await prisma.operationLog.findMany({
    where: { tool: "mcp.guard" },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { createdAt: true, status: true, summary: true },
  }).catch(() => []);
  return { last, guardLog };
}
