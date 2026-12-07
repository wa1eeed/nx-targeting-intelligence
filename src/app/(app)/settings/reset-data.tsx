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
      <p className="text-xs text-muted-foreground leading-relaxed">
        يحذف نهائياً: <span className="text-foreground">الشركات والفرص والحملات والمراسلات</span> وما يتبعها
        (جهات الاتصال، النشاط، المهام، الموجزات). ويُبقي: الإعدادات والمعرفة التجارية، ربط MCP وResend،
        قائمة المنع، وسجل العمليات. <span className="text-destructive font-medium">لا يمكن التراجع.</span>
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
                setResult(`تم التصفير: ${d.companies} شركة، ${d.opportunities} فرصة، ${d.campaigns} حملة، ${d.emails} رسالة.`);
                setConfirm("");
              } else {
                setErr(r.error === "confirm_mismatch" ? "كلمة التأكيد غير مطابقة." : "تعذّر التصفير — تحقّق من الصلاحية.");
              }
            })
          }
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          تصفير البيانات
        </Button>
      </div>
      {result ? (
        <p className="flex items-start gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-3.5 mt-px shrink-0" />{result}
        </p>
      ) : null}
      {err ? (
        <p className="flex items-start gap-1.5 text-[11px] text-destructive">
          <AlertTriangle className="size-3.5 mt-px shrink-0" />{err}
        </p>
      ) : null}
    </div>
  );
}
