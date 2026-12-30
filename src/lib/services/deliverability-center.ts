import { prisma } from "@/lib/prisma";
import { promises as dns } from "dns";
import { deliverabilityHealth, suppressionKind } from "@/lib/growth";
import { parseSpf, parseDmarc, parseDkim, type DnsCheck } from "@/lib/growth-complete";
import { createNotification } from "./notifications-center";
import { NOT_TEST_EMAIL } from "./test-data";
import { getBounceGuardState } from "./email-gate";
import { COUNTER_DEFINITIONS } from "@/lib/counter-definitions";

/** Deliverability center: 7/30/90-day periods, a 30-day daily trend, real
 *  SPF/DKIM/DMARC DNS checks with Arabic fix guidance, and threshold alerts
 *  as in-platform notifications. Read-only — never changes sending. */

async function periodStats(days: number, now = new Date()) {
  const since = new Date(now.getTime() - days * 86400000);
  const rows = await prisma.emailMessage.findMany({
    where: { direction: "Outbound", sentAt: { gte: since }, AND: [NOT_TEST_EMAIL] } as any,
    select: { status: true, sentAt: true }, take: 50000,
  }).catch(() => []);
  const suppressionRows = await prisma.suppression.findMany({
    where: { createdAt: { gte: since } }, select: { reason: true }, take: 50000,
  }).catch(() => [] as Array<{ reason: string | null }>);
  const suppressedTotal = suppressionRows.length;
  const unsubscribed = suppressionRows.filter((r) => suppressionKind(r.reason) === "unsubscribed").length;
  const input = {
    sent: rows.length,
    delivered: rows.filter((r: any) => ["Delivered", "Opened", "Clicked"].includes(r.status)).length,
    bounced: rows.filter((r: any) => r.status === "Bounced").length,
    complained: rows.filter((r: any) => r.status === "Complained").length,
    unsubscribed,
    suppressedTotal,
  };
  return { days, input, sentDefinition: COUNTER_DEFINITIONS.deliverabilitySent, health: deliverabilityHealth(input) };
}

export async function getDeliverabilityCenter(now = new Date()) {
  const [p7, p30, p90] = await Promise.all([periodStats(7, now), periodStats(30, now), periodStats(90, now)]);
  // 30-day daily trend (Riyadh calendar days).
  const since = new Date(now.getTime() - 30 * 86400000);
  const rows = await prisma.emailMessage.findMany({
    where: { direction: "Outbound", sentAt: { gte: since }, AND: [NOT_TEST_EMAIL] } as any,
    select: { status: true, sentAt: true }, take: 50000,
  }).catch(() => []);
  const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(d);
  const trendMap = new Map<string, { date: string; sent: number; delivered: number; bounced: number; complained: number; opened: number; clicked: number }>();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    trendMap.set(dayKey(d), { date: dayKey(d), sent: 0, delivered: 0, bounced: 0, complained: 0, opened: 0, clicked: 0 });
  }
  for (const r of rows as any[]) {
    if (!r.sentAt) continue;
    const bucket = trendMap.get(dayKey(new Date(r.sentAt)));
    if (!bucket) continue;
    bucket.sent++;
    if (["Delivered", "Opened", "Clicked"].includes(r.status)) bucket.delivered++;
    if (r.status === "Bounced") bucket.bounced++;
    if (r.status === "Complained") bucket.complained++;
    if (r.status === "Opened" || r.status === "Clicked") bucket.opened++;
    if (r.status === "Clicked") bucket.clicked++;
  }
  const alerts: string[] = [];
  for (const p of [p7, p30]) {
    if (p.health.level === "danger" || p.health.level === "watch") {
      alerts.push(`آخر ${p.days} أيام: ${p.health.notes.join(" ")}`);
    }
  }
  // Bounce guard state rides along so every surface shows the same
  // automated-send stop, its Arabic reason and the next step.
  const bounceGuard = await getBounceGuardState(now).catch(() => null);
  if (bounceGuard?.blocked && bounceGuard.reasonAr) {
    alerts.push(`${bounceGuard.reasonAr} الخطوة التالية: ${bounceGuard.nextStepAr}`);
  }
  return { periods: { "7": p7, "30": p30, "90": p90 }, trend30: [...trendMap.values()], alerts, bounceGuard };
}

/** Raise an in-platform notification when thresholds are crossed (deduped
 *  per day). Called from the cron tick; never throttles sending itself —
 *  the existing health auto-stop owns that decision. */
export async function maybeAlertDeliverability(now = new Date()): Promise<boolean> {
  const center = await getDeliverabilityCenter(now);
  if (!center.alerts.length) return false;
  const day = now.toISOString().slice(0, 10);
  const res = await createNotification({
    kind: "deliverability",
    title: "تنبيه سلامة إرسال",
    body: center.alerts.join(" "),
    href: "/settings",
    dedupeKey: `deliverability:${day}`,
  });
  return res.created;
}

export type TxtResolver = (host: string) => Promise<string[][]>;
const defaultResolver: TxtResolver = (host) => dns.resolveTxt(host);

/** Real DNS checks for a sending domain. DKIM selectors default to the
 *  common Resend/Google set; pass explicit selectors when known. */
export async function checkDomainDns(domain: string, opts: { dkimSelectors?: string[]; resolveTxt?: TxtResolver } = {}) {
  const clean = (domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(clean)) {
    return { ok: false as const, error: "نطاق غير صالح — مثال: nx.sa" };
  }
  const resolve = opts.resolveTxt ?? defaultResolver;
  const safe = async (host: string): Promise<string[][]> => {
    try { return await resolve(host); } catch { return []; }
  };
  const selectors = opts.dkimSelectors?.length ? opts.dkimSelectors : ["resend", "default", "google", "selector1", "selector2"];
  const [rootTxt, dmarcTxt, ...dkimTxts] = await Promise.all([
    safe(clean), safe(`_dmarc.${clean}`), ...selectors.map((s) => safe(`${s}._domainkey.${clean}`)),
  ]);
  const spf = parseSpf(rootTxt);
  const dmarc = parseDmarc(dmarcTxt);
  const dkimChecks = selectors.map((s, i) => ({ selector: s, ...parseDkim(s, dkimTxts[i]) }));
  const dkimOk = dkimChecks.find((c) => c.status === "ok");
  const dkim: DnsCheck & { selector?: string } = dkimOk
    ? { ...dkimOk }
    : { kind: "dkim", status: "missing", record: null,
        detail: `ما لقينا مفتاح DKIM عند المحددات المفحوصة (${selectors.join("، ")})`,
        fixAr: "انسخ سجل DKIM من مزود الإرسال (Resend ← Domains ← سجلات DNS) وأضفه TXT على المحدد المذكور هناك كما هو، ثم أعد الفحص بذلك المحدد." };
  const checks = [spf, dkim, dmarc];
  const overall = checks.some((c) => c.status === "fail" || c.status === "missing") ? "fail"
    : checks.some((c) => c.status === "warn") ? "warn" : "ok";
  return { ok: true as const, domain: clean, overall, checks, dkimSelectorsChecked: selectors };
}
