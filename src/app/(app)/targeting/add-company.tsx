"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Field, Select } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { addCompanyAndStartAction } from "@/lib/actions/companies";

const ERRORS: Record<string, string> = {
  name_required: "أدخل اسم العميل المحتمل (عربي أو إنجليزي).",
  invalid_email: "صيغة البريد غير صحيحة.",
  suppressed: "هذا البريد في الممنوعين من المراسلة — لا يُضاف للتواصل.",
  no_contact: "لبدء التواصل في حملة، أضِف بريداً أو جوالاً للعميل المحتمل.",
  save_failed: "تعذّر الحفظ. أعد المحاولة.",
};

export function AddCompany({ campaigns = [] }: { campaigns?: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [campaignId, setCampaignId] = useState("");
  const [when, setWhen] = useState<"now" | "after" | "at">("now");
  const [pending, start] = useTransition();
  const [error, setError] = useState<{ code: string; companyId?: string } | null>(null);

  const submit = (fd: FormData) =>
    start(async () => {
      setError(null);
      const res = await addCompanyAndStartAction(fd);
      if (res.ok) setOpen(false);
      else setError({ code: res.error || "error", companyId: res.companyId });
    });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null); }}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          إضافة عميل محتمل
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>إضافة عميل محتمل وبدء التواصل</DialogTitle>
          <DialogDescription>ضف عميلاً محتملاً تعرفه، واربطه بحملة، وحدد متى يبدأ التواصل معه.</DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="flex items-start gap-2 rounded-[16px] border border-destructive/30 bg-destructive/[0.06] px-3 py-2.5 text-sm text-destructive">
            <AlertTriangle className="size-4 mt-0.5 shrink-0" />
            {error.code === "duplicate" ? (
              <span>هالعميل المحتمل مسجّل مسبقاً. {error.companyId ? <Link href={`/targeting/${error.companyId}`} className="underline" onClick={() => setOpen(false)}>افتح صفحته ←</Link> : null}</span>
            ) : (
              <span>{ERRORS[error.code] || "تعذّر الحفظ."}</span>
            )}
          </div>
        ) : null}

        <form action={submit} className="space-y-4">
          {/* Company */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="الاسم (عربي)"><Input name="nameAr" placeholder="مؤسسة …" /></Field>
            <Field label="الاسم (إنجليزي)"><Input name="nameEn" dir="ltr" /></Field>
            <Field label="القطاع"><Input name="sector" /></Field>
            <Field label="المدينة"><Input name="city" /></Field>
            <Field label="الموقع الإلكتروني"><Input name="website" dir="ltr" placeholder="example.com" /></Field>
            <Field label="المصدر (كيف عرفناه)"><Input name="source" placeholder="معرفة شخصية / معرض / رابط" /></Field>
          </div>

          {/* Contact channels */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="البريد الإلكتروني"><Input name="email" dir="ltr" type="email" placeholder="info@example.com" /></Field>
            <Field label="الجوال / واتساب">
              <div className="flex gap-1.5" dir="ltr">
                <Select name="dial" defaultValue="+966" className="w-24 shrink-0">
                  <option value="+966">🇸🇦 +966</option>
                  <option value="+971">🇦🇪 +971</option>
                  <option value="+965">🇰🇼 +965</option>
                  <option value="+973">🇧🇭 +973</option>
                  <option value="+974">🇶🇦 +974</option>
                  <option value="+968">🇴🇲 +968</option>
                </Select>
                <Input name="mobile" dir="ltr" placeholder="5xxxxxxxx" />
              </div>
            </Field>
          </div>

          {/* Campaign + schedule */}
          <Field label="أضِف إلى حملة (اختياري)">
            <Select name="campaignId" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
              <option value="">— بلا حملة (حفظ العميل المحتمل فقط) —</option>
              {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>

          {campaignId ? (
            <div className="space-y-3 rounded-[22px] border border-border/70 bg-muted/20 p-3.5">
              <Field label="سبب الاستهداف / الحاجة"><Input name="need" placeholder="مثال: يحتاج نظام تتبّع أسطول" /></Field>
              <div>
                <span className="mb-1.5 block text-xs text-muted-foreground">موعد بدء التواصل</span>
                <div className="flex flex-wrap gap-2">
                  {([
                    { v: "now", label: "فوراً" },
                    { v: "after", label: "بعد مدة" },
                    { v: "at", label: "وقت محدد" },
                  ] as const).map((o) => (
                    <label key={o.v} className={"inline-flex items-center gap-1.5 rounded-[16px] border px-3 py-1.5 text-sm cursor-pointer " + (when === o.v ? "border-primary/40 bg-primary/5 text-primary" : "border-border")}>
                      <input type="radio" name="when" value={o.v} checked={when === o.v} onChange={() => setWhen(o.v)} className="size-3.5 accent-[hsl(var(--primary))]" />
                      {o.label}
                    </label>
                  ))}
                </div>
                {when === "after" ? (
                  <div className="flex items-center gap-1.5 mt-2" dir="rtl">
                    <span className="text-xs text-muted-foreground">بعد</span>
                    <Input name="afterValue" type="number" defaultValue={2} min={1} className="w-20" />
                    <Select name="afterUnit" defaultValue="days" className="w-24"><option value="days">يوم</option><option value="hours">ساعة</option></Select>
                  </div>
                ) : null}
                {when === "at" ? (
                  <div className="mt-2">
                    <Input name="atDatetime" type="datetime-local" dir="ltr" className="w-60" />
                    <p className="text-xs text-muted-foreground mt-1">بتوقيت الرياض.</p>
                  </div>
                ) : null}
              </div>
              <div className="space-y-1">
                <span className="block text-xs text-muted-foreground">الرسالة الأولى (اختياري — اتركها فارغة ليكتبها الذكاء الاصطناعي في الجولة)</span>
                <Input name="firstSubject" placeholder="الموضوع" className="mb-1.5" />
                <Textarea name="firstBody" rows={3} placeholder="نصّ الرسالة — بلا توقيع (تضيفه المنصة)." dir="auto" />
              </div>
            </div>
          ) : null}

          <div className="flex justify-start gap-2 pt-1">
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              {campaignId ? "حفظ وبدء التواصل" : "حفظ العميل المحتمل"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
