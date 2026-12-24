"use client";
import { useState, useTransition } from "react";
import { Check, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { LOSS_REASONS } from "@/lib/metrics";
import { moveOpportunityStatusAction } from "@/lib/actions/opportunities";

/**
 * Wave 4 won/lost capture dialog — the same dialog from every path that can
 * move an opportunity to a terminal status (board drag, quick-status ladder,
 * archive). Won requires the deal value; Lost requires a reason. The server
 * enforces the same rule, so bypassing this dialog cannot corrupt analytics.
 */
export function OutcomeDialog({
  opportunityId,
  toStatus,
  open,
  onClose,
  onDone,
}: {
  opportunityId: string;
  toStatus: "Won" | "Lost";
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const won = toStatus === "Won";
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{won ? "تسجيل صفقة مكسوبة" : "تسجيل خسارة"}</DialogTitle>
          <DialogDescription>
            {won
              ? "قيمة الصفقة إلزامية — تدخل في أرقام الإيراد، وبدونها تفسد."
              : "سبب الخسارة إلزامي — يدخل في تحليل أسباب الخسارة، وبدونه يفسد."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          action={(fd) => {
            setError(null);
            start(async () => {
              const r = await moveOpportunityStatusAction(opportunityId, toStatus, {
                dealValueSar: won ? Number(fd.get("dealValueSar")) : undefined,
                dealContractType: won ? String(fd.get("dealContractType") ?? "one_time") : undefined,
                reason: won ? undefined : String(fd.get("reason") ?? ""),
                note: won ? undefined : String(fd.get("note") ?? "").trim() || undefined,
              });
              if (r.ok) { onDone?.(); onClose(); }
              else setError(r.error ?? "تعذّر الحفظ");
            });
          }}
        >
          {won ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="قيمة الصفقة (ر.س)">
                <Input name="dealValueSar" type="number" inputMode="decimal" min={0.01} step="0.01" required dir="ltr" placeholder="0.00" />
              </Field>
              <Field label="نوع العقد">
                <Select name="dealContractType" defaultValue="one_time">
                  <option value="one_time">مرة واحدة</option>
                  <option value="monthly">اشتراك شهري</option>
                  <option value="yearly">اشتراك سنوي</option>
                </Select>
              </Field>
            </div>
          ) : (
            <>
              <Field label="سبب الخسارة">
                <Select name="reason" defaultValue={LOSS_REASONS[0]} required>
                  {LOSS_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </Select>
              </Field>
              <Field label="ملاحظة (اختياري)">
                <Input name="note" placeholder="تفصيل إضافي عن سبب الخسارة" />
              </Field>
            </>
          )}
          {error ? <p role="alert" className="text-sm font-semibold text-destructive">{error}</p> : null}
          <div className="flex justify-start gap-2 pt-1">
            <Button type="submit" variant={won ? "default" : "destructive"} disabled={pending} className="min-h-11">
              {won ? <Check className="size-4" /> : <XCircle className="size-4" />}
              {won ? "تسجيل الكسب" : "تسجيل الخسارة"}
            </Button>
            <Button type="button" variant="ghost" onClick={onClose} className="min-h-11">إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
