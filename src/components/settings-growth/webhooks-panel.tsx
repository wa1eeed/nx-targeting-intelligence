"use client";

import { useState } from "react";
import { Webhook, Plus, Send, Pencil, Trash2, X, KeyRound, Copy, Check, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import {
  createWebhookEndpointAction, updateWebhookEndpointAction,
  deleteWebhookEndpointAction, testWebhookEndpointAction,
} from "@/lib/actions/growth-complete";
import { Notice, Empty, SwitchRow, fmtDateTime, usePanelAction } from "./shared";

export type WebhookEndpoint = {
  id: string; name: string; url: string; events: string[]; enabled: boolean;
  secret: { configured: boolean; masked: string };
  lastStatus: string | null; lastError: string | null; createdAt: string;
};
export type WebhookDelivery = {
  id: string; endpointId: string; event: string; status: string; attempts: number;
  responseStatus: number | null; lastError: string | null; nextRetryAt: string | null; createdAt: string;
};

const fd = (obj: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.set(k, v);
  return f;
};

const DELIVERY_META: Record<string, { label: string; variant: "success" | "warning" | "danger" | "muted" | "info" }> = {
  delivered: { label: "وصل", variant: "success" },
  failed: { label: "فشل — بينعاد", variant: "warning" },
  dead: { label: "مات بعد 5 محاولات", variant: "danger" },
  pending: { label: "بانتظار الإرسال", variant: "info" },
};

function Code({ children }: { children: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <pre dir="ltr" className="overflow-x-auto rounded-xl bg-neutral-950 p-3.5 pl-14 font-mono text-[13px] leading-relaxed text-neutral-100">{children}</pre>
      <button type="button" aria-label="نسخ المثال"
        className="absolute end-2 top-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
        onClick={() => { navigator.clipboard?.writeText(children); setCopied(true); setTimeout(() => setCopied(false), 1600); }}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}

function EndpointForm({ initial, onDone, pending, run, onSecret }: {
  initial?: WebhookEndpoint; onDone: () => void; pending: boolean;
  run: (fn: () => Promise<any>, ok?: string | ((r: any) => string)) => void;
  onSecret: (s: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [events, setEvents] = useState((initial?.events ?? []).join(", "));
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [secret, setSecret] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const eventList = events.split(",").map((s) => s.trim()).filter(Boolean);
    if (initial) {
      run(() => updateWebhookEndpointAction(fd({
        id: initial.id, name, url, events: JSON.stringify(eventList),
        enabled: enabled ? "1" : "0", ...(secret ? { secret } : {}),
      })), "انحفظت نقطة الاستقبال.");
    } else {
      run(async () => {
        const res = await createWebhookEndpointAction(fd({ name, url, events: JSON.stringify(eventList), ...(secret ? { secret } : {}) }));
        if (res?.ok && res.secretOnce) onSecret(res.secretOnce);
        return res;
      }, "انشئت نقطة الاستقبال — انسخ سر التوقيع تحت، يظهر مرة وحدة بس.");
    }
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-primary/25 bg-primary/[0.02] p-4">
      <p className="font-extrabold">{initial ? `تعديل «${initial.name}»` : "نقطة استقبال جديدة"}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="الاسم"><Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="مثال: نظام CRM عندنا" /></Field>
        <Field label="رابط الاستقبال" hint="لازم https (http مسموح لـ localhost للتجربة بس). الشبكات الداخلية مرفوضة.">
          <Input value={url} onChange={(e) => setUrl(e.target.value)} required dir="ltr" placeholder="https://example.com/hooks/isales" />
        </Field>
        <Field label="الأحداث (اختياري)" hint="افصل بفاصلة، أو اتركها فاضية لاستقبال كل الأحداث. أمثلة: booking.created, subscriber.confirmed, trigger.converted, reply.received">
          <Input value={events} onChange={(e) => setEvents(e.target.value)} dir="ltr" placeholder="booking.created, reply.received" />
        </Field>
        <Field label={initial ? "سر توقيع جديد (اختياري)" : "سر التوقيع (اختياري)"}
          hint={initial ? "اتركه فاضياً للإبقاء على الحالي. السر محفوظ مشفراً وما يظهر بعد الحفظ." : "اتركه فاضياً ونولّد لك واحداً يظهر مرة وحدة عند الإنشاء."}>
          <Input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} dir="ltr" autoComplete="off" placeholder="••••••••" />
        </Field>
      </div>
      <SwitchRow label="النقطة شغالة" desc="الموقوفة ما تستقبل أي حدث." checked={enabled} onChange={setEnabled} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>{initial ? "حفظ التعديل" : "إنشاء النقطة"}</Button>
        <Button type="button" variant="ghost" onClick={onDone}><X className="size-4" />إلغاء</Button>
      </div>
    </form>
  );
}

export function WebhooksPanel({ endpoints, deliveries, appUrl }: {
  endpoints: WebhookEndpoint[]; deliveries: WebhookDelivery[]; appUrl: string;
}) {
  const { msg, pending, run } = usePanelAction();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [secretOnce, setSecretOnce] = useState<string | null>(null);
  const [deliveryFilter, setDeliveryFilter] = useState("all");
  const endpointName = (id: string) => endpoints.find((e) => e.id === id)?.name ?? "نقطة محذوفة";
  const shownDeliveries = deliveries.filter((d) => deliveryFilter === "all" || d.status === deliveryFilter);

  return (
    <div className="space-y-5">
      <Notice msg={msg} />
      {secretOnce ? (
        <div role="alert" className="rounded-2xl border border-amber-500/40 bg-amber-500/[0.07] p-4">
          <p className="flex items-center gap-2 font-extrabold text-amber-800 dark:text-amber-200">
            <KeyRound className="size-5" aria-hidden />سر التوقيع — يظهر مرة وحدة بس
          </p>
          <p className="mt-1 text-[13px] leading-relaxed">انسخه الآن وحطه عند المستقبِل للتحقق من التوقيع. بعد ما تغلق هذي الرسالة ما نقدر نعرضه لك — يبقى محفوظاً مشفراً عندنا.</p>
          <div className="mt-2"><Code>{secretOnce}</Code></div>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => setSecretOnce(null)}>نسخته، أغلق</Button>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <ArrowUpFromLine className="size-5 text-primary" aria-hidden />نقاط صادرة — نرسل لها أحداث المنصة ({endpoints.length})
            {!creating ? (
              <Button size="sm" className="ms-auto" onClick={() => { setCreating(true); setEditingId(null); }}>
                <Plus className="size-4" />نقطة جديدة
              </Button>
            ) : null}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            كل طلب موقّع بترويسة <code className="font-mono" dir="ltr">X-iSales-Signature: sha256=HMAC(body)</code> بسر النقطة.
            إذا فشل التسليم نعيد المحاولة بتراجع 1 ثم 5 ثم 30 ثم 120 ثم 720 دقيقة — خمس محاولات وبعدها يوقف.
          </p>
          {creating ? <EndpointForm onDone={() => setCreating(false)} pending={pending} run={run} onSecret={setSecretOnce} /> : null}
          {endpoints.length === 0 && !creating ? (
            <Empty title="لا نقاط صادرة بعد" desc="أضف رابط نظامك الخارجي ليصله كل حدث مهم (حجز، اشتراك مؤكد، محفز…) موقّعاً ومسجلاً هنا." />
          ) : endpoints.map((e) => (
            <article key={e.id} className="rounded-2xl border border-border/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-extrabold">{e.name}</h4>
                <Badge variant={e.enabled ? "success" : "muted"}>{e.enabled ? "شغالة" : "موقوفة"}</Badge>
                {e.lastStatus ? (
                  <Badge variant={DELIVERY_META[e.lastStatus]?.variant ?? "muted"}>آخر تسليم: {DELIVERY_META[e.lastStatus]?.label ?? e.lastStatus}</Badge>
                ) : <Badge variant="muted">ما انرسل لها شي بعد</Badge>}
                <span className="ms-auto inline-flex items-center gap-1 text-[13px] text-muted-foreground">
                  <KeyRound className="size-3.5" aria-hidden />
                  السر {e.secret.configured ? <span dir="ltr" className="font-mono">{e.secret.masked}</span> : "غير مضبوط"}
                </span>
              </div>
              <p className="mt-1.5 break-all font-mono text-[13px] text-muted-foreground" dir="ltr">{e.url}</p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                الأحداث: {e.events.length ? <span dir="ltr" className="font-mono text-[13px]">{e.events.join(", ")}</span> : "كل الأحداث"}
                {e.lastError ? <span className="text-destructive"> · آخر خطأ: {e.lastError}</span> : null}
              </p>
              {editingId === e.id ? (
                <div className="mt-3"><EndpointForm initial={e} onDone={() => setEditingId(null)} pending={pending} run={run} onSecret={setSecretOnce} /></div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" disabled={pending}
                    onClick={() => run(() => testWebhookEndpointAction(fd({ id: e.id })),
                      (res) => res.ok ? "وصل اختبار test.ping بنجاح — شوفه في سجل التسليم تحت." : `الاختبار ما وصل (الحالة: ${DELIVERY_META[res.status]?.label ?? res.status}) — بينعاد تلقائياً، راجِع الرابط والمستقبِل.`)}>
                    <Send className="size-4" />اختبار إرسال
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditingId(e.id); setCreating(false); }}>
                    <Pencil className="size-4" />تعديل
                  </Button>
                  {confirmDelete === e.id ? (
                    <>
                      <Button size="sm" variant="destructive" disabled={pending}
                        onClick={() => { run(() => deleteWebhookEndpointAction(fd({ id: e.id })), "انحذفت النقطة وسجل تسليمها."); setConfirmDelete(null); }}>
                        أكّد الحذف
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>تراجع</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(e.id)}>
                      <Trash2 className="size-4" />حذف
                    </Button>
                  )}
                </div>
              )}
            </article>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <Webhook className="size-5 text-primary" aria-hidden />سجل التسليم ({deliveries.length})
            <span className="ms-auto flex flex-wrap gap-1.5" role="group" aria-label="تصفية السجل بالحالة">
              {[["all", "الكل"], ["delivered", "وصل"], ["failed", "بينعاد"], ["dead", "مات"]].map(([v, l]) => (
                <button key={v} type="button" aria-pressed={deliveryFilter === v} onClick={() => setDeliveryFilter(v)}
                  className={deliveryFilter === v
                    ? "inline-flex min-h-11 items-center rounded-xl bg-primary px-3.5 text-[13px] font-extrabold text-primary-foreground"
                    : "inline-flex min-h-11 items-center rounded-xl border border-border px-3.5 text-[13px] font-semibold text-muted-foreground hover:bg-accent/60"}>
                  {l}
                </button>
              ))}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {shownDeliveries.length === 0 ? (
            <Empty title="لا تسليمات هنا" desc="جرّب «اختبار إرسال» على نقطة، ويظهر التسليم هنا بحالته وعدد محاولاته." />
          ) : (
            <ul className="divide-y divide-border/60">
              {shownDeliveries.slice(0, 50).map((d) => {
                const meta = DELIVERY_META[d.status] ?? { label: d.status, variant: "muted" as const };
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">
                        <span dir="ltr" className="font-mono text-[13px]">{d.event}</span>
                        <span className="font-normal text-muted-foreground"> ← {endpointName(d.endpointId)}</span>
                      </p>
                      <p className="text-[13px] leading-relaxed text-muted-foreground tabular-nums">
                        {fmtDateTime(d.createdAt)} · المحاولات {d.attempts} من 5
                        {d.responseStatus ? ` · رد المستقبِل HTTP ${d.responseStatus}` : ""}
                        {d.status === "failed" && d.nextRetryAt ? ` · المحاولة الجاية ${fmtDateTime(d.nextRetryAt)}` : ""}
                        {d.lastError ? <span className="text-destructive"> · {d.lastError}</span> : null}
                      </p>
                    </div>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowDownToLine className="size-5 text-primary" aria-hidden />Webhook وارد — أنظمتك ترسل لنا
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-[13px] leading-relaxed">
          <p>
            نظام خارجي يقدر يرسل حقائق محفزات سعودية أو نتائج مكالمات إلى المنصة، بشرط التوقيع.
            السر يُضبط في بيئة الخادم باسم <code className="font-mono" dir="ltr">ISALES_WEBHOOK_SECRET</code> — بدون سر مضبوط، الوارد يرفض كل شي.
            كل حقيقة توصل من هنا تنوسم بمصدر «Webhook وارد» صراحة.
          </p>
          <div>
            <p className="mb-1.5 font-extrabold">الطلب</p>
            <Code>{`POST ${appUrl}/api/webhooks/incoming
Content-Type: application/json
x-isales-signature: sha256=<HMAC-SHA256(body, ISALES_WEBHOOK_SECRET)>

{
  "type": "saudi_trigger",
  "companyId": "<معرف العميل المحتمل في iSales>",
  "commercialRegExpiresAt": "2027-03-01",
  "licenseExpiresAt": "2027-05-15",
  "tenderMatches": 2,
  "newBranchAt": "2026-12-20"
}`}</Code>
          </div>
          <div>
            <p className="mb-1.5 font-extrabold">أنواع الأحداث المقبولة</p>
            <ul className="list-disc space-y-1 ps-5">
              <li><code className="font-mono" dir="ltr">saudi_trigger</code> — حقائق محفز على شركة (انتهاء سجل/ترخيص، مطابقات، فرع جديد) بمصدر Webhook وارد.</li>
              <li><code className="font-mono" dir="ltr">call_completed</code> — نتيجة مكالمة (<code className="font-mono" dir="ltr">phone, outcome, summary, transcript</code>) تنسجل في سجل المكالمات والخط الزمني.</li>
              <li><code className="font-mono" dir="ltr">whatsapp_reply</code> و<code className="font-mono" dir="ltr">crm_update</code> — تنسجل على الخط الزمني للعميل المحتمل.</li>
            </ul>
          </div>
          <div>
            <p className="mb-1.5 font-extrabold">مثال توقيع (Node.js)</p>
            <Code>{`import { createHmac } from "crypto";
const body = JSON.stringify(event);
const signature = "sha256=" +
  createHmac("sha256", process.env.ISALES_WEBHOOK_SECRET)
    .update(body).digest("hex");
await fetch("${appUrl}/api/webhooks/incoming", {
  method: "POST",
  headers: { "Content-Type": "application/json",
             "x-isales-signature": signature },
  body,
});`}</Code>
          </div>
          <p className="text-muted-foreground">
            الرد الناجح: <code className="font-mono" dir="ltr">{`{ "ok": true, "triggers": [...], "source": "webhook" }`}</code> —
            والتوقيع الغلط يرجع <code className="font-mono" dir="ltr">401 bad_signature</code>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
