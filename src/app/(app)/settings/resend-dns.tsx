import { Send, Inbox, ShieldCheck, Globe } from "lucide-react";
import { CopyField } from "@/components/ui/copy-field";
import { DomainVerify } from "./domain-verify";

type Rec = {
  kind: string;
  name: string;
  value: string;
  priority?: string;
  note?: string;
  /** true when the exact value must be copied from the Resend dashboard (unique per domain). */
  fromDashboard?: boolean;
};

function RecordRow({ r }: { r: Rec }) {
  return (
    <div className="rounded-[18px] border border-border/70 bg-gradient-to-l from-[#046077]/[0.06] to-transparent p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[13px] font-bold text-primary">{r.kind}</span>
        {r.priority ? <span className="text-[13px] text-muted-foreground">الأولوية: <b className="tabular-nums">{r.priority}</b></span> : null}
        {r.fromDashboard ? <span className="rounded-md bg-amber-500/12 px-2 py-0.5 text-[13px] font-semibold text-amber-800 dark:text-amber-300">القيمة من لوحة Resend</span> : null}
      </div>
      <div className="space-y-1.5">
        <div>
          <div className="mb-1 text-[13px] text-muted-foreground">الاسم / المضيف (Name / Host)</div>
          <CopyField value={r.name} />
        </div>
        <div>
          <div className="mb-1 text-[13px] text-muted-foreground">القيمة (Value)</div>
          <CopyField value={r.value} />
        </div>
      </div>
      {r.note ? <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{r.note}</p> : null}
    </div>
  );
}

function Group({ icon, title, hint, records }: { icon: React.ReactNode; title: string; hint: string; records: Rec[] }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-[14px] bg-primary/10 text-primary">{icon}</span>
        <div>
          <div className="text-sm font-bold">{title}</div>
          <div className="text-[13px] text-muted-foreground">{hint}</div>
        </div>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {records.map((r, i) => <RecordRow key={i} r={r} />)}
      </div>
    </div>
  );
}

export function ResendDnsGuide({ sendingDomain, replyDomain }: { sendingDomain?: string; replyDomain?: string }) {
  const sd = (sendingDomain || "yourdomain.com").trim();
  const rd = (replyDomain || `reply.${sd}`).trim();

  const sending: Rec[] = [
    { kind: "MX", name: `send.${sd}`, value: "feedback-smtp.<region>.amazonses.com", priority: "10", fromDashboard: true, note: "سجل ملاحظات الارتداد/الشكوى. المنطقة (region) تظهر في لوحة Resend." },
    { kind: "TXT · SPF", name: `send.${sd}`, value: "v=spf1 include:amazonses.com ~all", note: "قد تعرضه Resend كسجل CNAME بدلاً من TXT — استخدم ما تعرضه لوحتك." },
    { kind: "TXT · DKIM", name: `resend._domainkey.${sd}`, value: "p=MIGfMA0GCSq… (مفتاح فريد)", fromDashboard: true, note: "مفتاح عام فريد لكل نطاق — انسخه كاملاً من لوحة Resend." },
    { kind: "TXT · DMARC", name: `_dmarc.${sd}`, value: "v=DMARC1; p=none;", note: "مُوصى به (اختياري). تأكّد أولاً أن البريد يمرّ SPF وDKIM قبل التشديد." },
  ];
  const receiving: Rec[] = [
    { kind: "MX", name: rd, value: "inbound المُعطى من Resend", priority: "10", fromDashboard: true, note: "فعّل Inbound في Resend لنطاق الردود، ثم انسخ قيمة MX التي يعطيها. إليه تصل ردود العملاء فيربطها Webhook بالفرصة." },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded-[18px] border border-primary/20 bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-3.5 py-3 text-[13px] leading-relaxed">
        <Globe className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>
          أضِف هذه السجلات عند مزوّد نطاقك (DNS). <b>القيم الدقيقة لـDKIM وMX تُنسخ من لوحة Resend ← Domains ← الزر Records</b> (فريدة لكل نطاق) — وما يظهر هنا هو البنية والأسماء الجاهزة للنسخ. لا تُفعّل وكيل Cloudflare (Proxy) على سجلات CNAME حتى تتحقّق.
        </span>
      </div>

      <ol className="grid gap-2 text-[13px] sm:grid-cols-3">
        {["الخطوة 1: افتح لوحة Resend ← Domains وأضف نطاقك، وانسخ سجلاته.",
          "الخطوة 2: الصق السجلات تحت عند مزود نطاقك (DNS) بزر النسخ جنب كل قيمة.",
          "الخطوة 3: انتظر انتشار DNS، غالباً لين 15 دقيقة، وبعدها تحقق تحت."].map((t) => (
          <li key={t} className="rounded-[16px] border border-border/70 bg-gradient-to-l from-[#046077]/[0.06] to-transparent p-3 leading-relaxed">{t}</li>
        ))}
      </ol>
      <Group icon={<Send className="size-4" />} title={`الإرسال — توثيق النطاق ${sd}`} hint="تمنع رفض رسائلك وتضعها في البريد الوارد لا السبام (SPF + DKIM + DMARC)." records={sending} />
      <Group icon={<Inbox className="size-4" />} title={`الاستقبال — نطاق الردود ${rd}`} hint="يجعل ردود العملاء تصل للمنصة وتُربط بالفرصة تلقائياً." records={receiving} />

      <DomainVerify defaultDomain={sendingDomain || ""} />
      <div className="flex items-start gap-2 rounded-[18px] border border-border/70 bg-gradient-to-l from-[#046077]/[0.06] to-transparent px-3.5 py-3 text-[13px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        <span>
          بعد الإضافة: اضغط «تحقّق» في لوحة Resend (غالباً خلال 15 دقيقة). ثم وجّه Webhook التسليم في Resend إلى
          <code className="mx-1 font-mono" dir="ltr">/api/webhooks/resend</code>
          وWebhook الاستقبال (Inbound) إلى
          <code className="mx-1 font-mono" dir="ltr">/api/webhooks/resend</code>.
          هذه الإعدادات محفوظة لحسابك، وعند تحويل المنصة لخدمة متعددة المستخدمين سيضبط كل مشترِك نطاقه بشكل مستقل ومعزول.
        </span>
      </div>
    </div>
  );
}
