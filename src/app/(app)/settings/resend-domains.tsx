import { Globe, CheckCircle2, Clock, XCircle, RefreshCw, Plus, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CopyField } from "@/components/ui/copy-field";
import { resendApiConfigured, listResendDomainsWithRecords, type ResendRecord } from "@/lib/services/resend-domains";
import { addResendDomainAction, verifyResendDomainAction } from "@/lib/actions/diagnostics";
import { ResendDnsGuide } from "./resend-dns";

function statusBadge(status?: string) {
  const s = (status || "").toLowerCase();
  if (s === "verified") return { v: "success" as const, t: "موثّق", Icon: CheckCircle2 };
  if (s === "failed" || s === "failure" || s === "temporary_failure") return { v: "danger" as const, t: "فشل", Icon: XCircle };
  return { v: "warning" as const, t: "قاعد يتحقق", Icon: Clock };
}

function RecordRow({ r }: { r: ResendRecord }) {
  const st = statusBadge(r.status);
  return (
    <div className="rounded-[18px] border border-border/70 bg-gradient-to-l from-[#046077]/[0.06] to-transparent p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[13px] font-bold text-primary">{r.record || r.type}</span>
        <span className="text-[13px] text-muted-foreground">{r.type}</span>
        {r.priority != null ? <span className="text-[13px] text-muted-foreground">الأولوية: <b className="tabular-nums">{r.priority}</b></span> : null}
        <Badge variant={st.v} className="ms-auto"><st.Icon className="size-3" />{st.t}</Badge>
      </div>
      <div className="space-y-1.5">
        <div>
          <div className="mb-1 text-[13px] text-muted-foreground">الاسم / المضيف (Name)</div>
          <CopyField value={r.name} />
        </div>
        <div>
          <div className="mb-1 text-[13px] text-muted-foreground">القيمة (Value)</div>
          <CopyField value={r.value} />
        </div>
      </div>
    </div>
  );
}

/** Live Resend domains + their exact DNS records and verification status, managed from
 *  the platform (no need to open the Resend dashboard). Falls back to the static guide
 *  when the API key is not configured. */
export async function ResendDomains({ sendingDomain, replyDomain }: { sendingDomain?: string; replyDomain?: string }) {
  if (!resendApiConfigured()) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-[18px] border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-3 text-[13px] leading-relaxed text-amber-700 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>أضِف <code className="font-mono">RESEND_API_KEY</code> في البيئة لتسحب المنصة نطاقاتك وسجلاتها وحالة تحقّقها مباشرة من Resend. إلى حينه، إليك دليل السجلات المحسوب من نطاقك:</span>
        </div>
        <ResendDnsGuide sendingDomain={sendingDomain} replyDomain={replyDomain} />
      </div>
    );
  }

  const { ok, domains, error } = await listResendDomainsWithRecords();

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded-[18px] border border-primary/20 bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-3.5 py-3 text-[13px] leading-relaxed">
        <Globe className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>هذه نطاقاتك وسجلاتها <b>مسحوبة مباشرة من Resend</b> عبر الـAPI، مع حالة التحقق لكل سجل. أضِف السجلات عند مزوّد نطاقك ثم اضغط «تحقّق». القيم هنا دقيقة وجاهزة للنسخ.</span>
      </div>

      {/* Add a domain */}
      <form action={addResendDomainAction} className="flex flex-wrap items-end gap-2 rounded-[18px] border border-border/70 p-3">
        <div className="min-w-0 flex-1 space-y-1">
          <label className="text-[13px] text-muted-foreground">إضافة نطاق جديد إلى Resend</label>
          <Input name="name" dir="ltr" placeholder="nx.sa أو reply.nx.sa" className="text-[13px]" />
        </div>
        <Button type="submit" size="sm"><Plus className="size-4" />إضافة نطاق</Button>
      </form>

      {!ok ? (
        <div className="flex items-start gap-2 rounded-[18px] border border-destructive/25 bg-destructive/[0.05] px-3.5 py-3 text-[13px] text-destructive">
          <XCircle className="mt-0.5 size-4 shrink-0" />
          <span>تعذّر جلب النطاقات من Resend{error ? ` — ${error}` : ""}. تحقّق من صحة المفتاح.</span>
        </div>
      ) : domains.length === 0 ? (
        <p className="rounded-[18px] border border-dashed border-border/70 px-4 py-6 text-center text-[13px] text-muted-foreground">لا نطاقات في حساب Resend بعد — أضِف نطاقك أعلاه.</p>
      ) : (
        <div className="space-y-4">
          {domains.map((d) => {
            const st = statusBadge(d.status);
            return (
              <div key={d.id} className="rounded-[22px] border border-border/70 bg-card p-4 card-elev">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-[14px] bg-primary/10 text-primary"><Globe className="size-4" /></span>
                  <span className="font-bold" dir="ltr">{d.name}</span>
                  <Badge variant={st.v}><st.Icon className="size-3" />{st.t}</Badge>
                  {d.region ? <span className="text-[13px] text-muted-foreground" dir="ltr">{d.region}</span> : null}
                  <form action={verifyResendDomainAction} className="ms-auto">
                    <input type="hidden" name="id" value={d.id} />
                    <Button type="submit" size="sm" variant="outline"><RefreshCw className="size-3.5" />تحقّق</Button>
                  </form>
                </div>
                {d.records.length ? (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {d.records.map((r, i) => <RecordRow key={i} r={r} />)}
                  </div>
                ) : (
                  <p className="text-[13px] text-muted-foreground">ما فيه سجلات لهذا النطاق.</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="flex items-start gap-2 rounded-[18px] border border-border/70 bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-3.5 py-3 text-[13px] leading-relaxed text-muted-foreground">
        <RefreshCw className="mt-0.5 size-4 shrink-0" />
        أضِف السجلات عند مزوّد نطاقك (DNS)، ثم «تحقّق» (غالباً خلال 15 دقيقة). للاستقبال، فعّل Inbound في Resend ووجّهه إلى <code className="mx-1 font-mono" dir="ltr">/api/webhooks/resend</code>. الإدارة كلها من هنا — لا حاجة لفتح لوحة Resend. وعند التحويل لخدمة متعددة المستخدمين سيدير كل مشترِك نطاقه بشكل مستقل ومعزول.
      </p>
    </div>
  );
}
