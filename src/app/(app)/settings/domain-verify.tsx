"use client";
import { useState } from "react";
import { CheckCircle2, XCircle, AlertTriangle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Check = { kind: string; status: string; detail: string; fixAr: string };
const LABEL: Record<string, string> = { spf: "SPF — مين يحق له يرسل باسم نطاقك", dkim: "DKIM — توقيع رسائلك", dmarc: "DMARC — وش يصير بالرسائل المشبوهة" };
const STATE: Record<string, string> = { ok: "سليم", warn: "يحتاج انتباه", fail: "فيه مشكلة", missing: "مو موجود للحين" };

/** Step 4 of guided domain setup: verify button with plain per-record
 *  pass/fail and exactly what to do next on failure. */
export function DomainVerify({ defaultDomain }: { defaultDomain: string }) {
  const [domain, setDomain] = useState(defaultDomain);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ overall?: string; checks?: Check[]; error?: string } | null>(null);
  const verify = async () => {
    setBusy(true); setResult(null);
    try {
      const { checkSendingDomainAction } = await import("@/lib/actions/domain-check");
      const r: any = await checkSendingDomainAction(domain);
      setResult(r.ok ? r : { error: r.error });
    } catch { setResult({ error: "ما قدرنا نفحص النطاق الحين. جرّب مرة ثانية بعد شوي." }); }
    setBusy(false);
  };
  return (
    <div className="space-y-3 rounded-[18px] border border-border/70 bg-gradient-to-l from-[#046077]/[0.06] to-transparent p-4">
      <p className="text-sm font-bold">الخطوة 4: تحقق إن السجلات اشتغلت</p>
      <div className="flex flex-wrap gap-2">
        <Input value={domain} onChange={(e) => setDomain(e.target.value)} dir="ltr"
          placeholder="yourdomain.com" aria-label="نطاق الإرسال" className="max-w-xs" />
        <Button type="button" onClick={verify} disabled={busy || !domain.trim()}>
          <ShieldCheck className="size-4" />{busy ? "يفحص السجلات..." : "تحقق الحين"}
        </Button>
      </div>
      {result?.error && <p role="alert" className="text-sm text-amber-800 dark:text-amber-300">{result.error}</p>}
      {result?.checks && (
        <div className="space-y-2" aria-live="polite">
          <p className="text-sm font-bold">
            {result.overall === "ok" ? "نطاقك جاهز للإرسال، كل السجلات سليمة."
              : result.overall === "warn" ? "نطاقك يشتغل، بس فيه ملاحظة تحت تحتاج انتباهك."
              : "لسا فيه سجل ناقص أو غلط، صلحه تحت وبعدها أعد التحقق. تغييرات DNS تاخذ غالباً لين 15 دقيقة وتنتشر."}
          </p>
          {result.checks.map((c) => (
            <div key={c.kind} className="flex items-start gap-2 rounded-[16px] border border-border bg-background p-3 text-sm">
              {c.status === "ok" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                : c.status === "warn" ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                : <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" />}
              <div>
                <p className="font-bold">{LABEL[c.kind] ?? c.kind}: {STATE[c.status] ?? c.status}</p>
                <p className="text-[13px] text-muted-foreground">{c.detail}</p>
                {c.status !== "ok" && <p className="mt-1 text-[13px]"><b>وش تسوي:</b> {c.fixAr}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
