"use client";
import { useState, useTransition } from "react";
import { Plug, Send, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { testMcpAction, sendTestEmailAction } from "@/lib/actions/diagnostics";

const emailErrors: Record<string, string> = {
  provider_not_configured: "مزوّد البريد (Resend) ما انضبط للحين — أضف RESEND_API_KEY.",
  no_from_address: "لا يوجد عنوان مُرسِل — اضبط RESEND_FROM أو عنوان المُرسِل بالأسفل.",
  no_admin_email: "لا يوجد عنوان مدير (ADMIN_EMAIL) لإرسال الاختبار إليه.",
};

type R = { ok: boolean; msg: string } | null;

export function Diagnostics() {
  const [mcp, setMcp] = useState<R>(null);
  const [mail, setMail] = useState<R>(null);
  const [p1, s1] = useTransition();
  const [p2, s2] = useTransition();

  return (
    <div className="space-y-3">
      <div>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start"
          disabled={p1}
          onClick={() =>
            s1(async () => {
              setMcp(null);
              const r = await testMcpAction();
              setMcp(
                r.ok
                  ? { ok: true, msg: `الاتصال سليم — ${r.tools} أداة متاحة لأي عميل MCP.` }
                  : { ok: false, msg: r.error ? `فشل: ${r.error}` : !r.tokenSet ? "الرمز (MCP_TOKEN) غير مُعد." : "لم تُرجَع أدوات." },
              );
            })
          }
        >
          {p1 ? <Loader2 className="size-4 animate-spin" /> : <Plug className="size-4" />}
          اختبر ربط الذكاء الاصطناعي
        </Button>
        {mcp ? <Result r={mcp} /> : null}
      </div>

      <div>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start"
          disabled={p2}
          onClick={() =>
            s2(async () => {
              setMail(null);
              const r = await sendTestEmailAction();
              setMail(
                r.ok
                  ? { ok: true, msg: `أُرسلت رسالة اختبار إلى ${r.to}.` }
                  : { ok: false, msg: emailErrors[r.error ?? ""] ?? `تعذّر الإرسال: ${r.error}` },
              );
            })
          }
        >
          {p2 ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          إرسال رسالة اختبار
        </Button>
        {mail ? <Result r={mail} /> : null}
      </div>
    </div>
  );
}

function Result({ r }: { r: { ok: boolean; msg: string } }) {
  return (
    <p className={`mt-1.5 flex items-start gap-1.5 text-[13px] leading-relaxed ${r.ok ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}`}>
      {r.ok ? <CheckCircle2 className="size-3.5 mt-px shrink-0" /> : <XCircle className="size-3.5 mt-px shrink-0" />}
      {r.msg}
    </p>
  );
}
