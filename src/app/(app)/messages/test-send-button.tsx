"use client";
import { useState, useTransition } from "react";
import { Send, Loader2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendTestEmailAction } from "@/lib/actions/emails";

const ERRORS: Record<string, string> = {
  invalid_email: "بريد غير صحيح.",
  not_found: "ما لقينا الرسالة.",
  provider_not_configured: "مزوّد البريد (Resend) ما انضبط للحين.",
  no_from_address: "لا يوجد عنوان مُرسِل.",
  no_recipient: "اكتب بريد للاختبار.",
  no_id: "احفظ الرسالة أول.",
};

/**
 * Sends a test copy of the draft (final rendered form, incl. inherited campaign
 * assets) to the manager's own inbox. Leave the field blank to use the login
 * email. Does not touch the draft or the pipeline.
 */
export function TestSendButton({ emailId }: { emailId: string }) {
  const [to, setTo] = useState("");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const send = () =>
    start(async () => {
      setResult(null);
      const fd = new FormData();
      fd.append("id", emailId);
      if (to.trim()) fd.append("toEmail", to.trim());
      const res = await sendTestEmailAction(fd);
      if (res.ok) setResult({ ok: true, msg: `أُرسلت إلى ${(res as any).to}` });
      else setResult({ ok: false, msg: ERRORS[(res as any).error] || "تعذّر الإرسال." });
    });

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
        <Input
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="بريدك (اتركه فارغاً لبريد الدخول)"
          dir="ltr"
          className="w-full min-w-0 sm:w-56"
        />
        <Button type="button" variant="secondary" size="sm" onClick={send} disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          اختبار
        </Button>
      </div>
      {result ? (
        <span className={`inline-flex items-center gap-1 text-xs ${result.ok ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}`}>
          {result.ok ? <Check className="size-3" /> : <X className="size-3" />}
          {result.msg}
        </span>
      ) : null}
    </div>
  );
}
