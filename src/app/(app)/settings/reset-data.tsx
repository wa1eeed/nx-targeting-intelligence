"use client";
import { useState, useTransition } from "react";
import { Trash2, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resetDataAction } from "@/lib/actions/reset";
import { RESET_CONFIRM_WORD } from "@/lib/reset-constants";

export function ResetData() {
  const [confirm, setConfirm] = useState("");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const ready = confirm.trim() === RESET_CONFIRM_WORD;

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-muted-foreground leading-relaxed">
        يحذف نهائياً: <span className="text-foreground">العملاء المحتملون والفرص والحملات والرسائل</span> وما يتبعها
        (جهات الاتصال، النشاط، المهام، الموجزات). ويُبقي: الإعدادات ووش نبيع ولمن، ربط MCP وResend،
        الممنوعين من المراسلة، وسجل العمليات. <span className="text-destructive font-medium">ما تقدر ترجعها.</span>
      </p>
      <div className="flex items-center gap-2">
        <Input
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder={`اكتب «${RESET_CONFIRM_WORD}» للتأكيد`}
          className="text-sm"
        />
        <Button
          variant="destructive"
          disabled={!ready || pending}
          onClick={() =>
            start(async () => {
              setResult(null);
              setErr(null);
              const fd = new FormData();
              fd.set("confirm", confirm.trim());
              const r = await resetDataAction(fd);
              if (r.ok) {
                const d = r.deleted!;
                setResult(`تم التصفير: ${d.companies} عميل محتمل، ${d.opportunities} فرصة، ${d.campaigns} حملة، ${d.emails} رسالة.`);
                setConfirm("");
              } else {
                setErr(r.error === "confirm_mismatch" ? "كلمة التأكيد غلط." : "تعذّر التصفير — تحقّق من الصلاحية.");
              }
            })
          }
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          احذف كل البيانات
        </Button>
      </div>
      {result ? (
        <p className="flex items-start gap-1.5 text-[13px] text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="size-3.5 mt-px shrink-0" />{result}
        </p>
      ) : null}
      {err ? (
        <p className="flex items-start gap-1.5 text-[13px] text-destructive">
          <AlertTriangle className="size-3.5 mt-px shrink-0" />{err}
        </p>
      ) : null}
    </div>
  );
}
