"use client";
import { useState } from "react";
import { Upload, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { LEAD_FIELDS, type LeadField } from "@/lib/lead-import";

type Preview = {
  headers: string[]; mapping: Partial<Record<LeadField, number>>;
  summary: string; errors: string[];
  sample: Partial<Record<LeadField, string>>[];
};

/** Lead import ease: upload CSV or paste from Excel, map columns, see
 *  dedupe/suppression counts and human errors BEFORE anything is imported. */
export function LeadImport() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const runPreview = async (t: string, mapping?: Partial<Record<LeadField, number>>) => {
    setBusy(true); setNote("");
    try {
      const { previewLeadImportAction } = await import("@/lib/actions/lead-import");
      const r: any = await previewLeadImportAction(t, mapping);
      if (r.ok) setPreview(r); else { setPreview(null); setNote(r.message); }
    } catch { setNote("ما قدرنا نقرأ الملف. تأكد إنه CSV أو صفوف منسوخة من Excel مع سطر العناوين."); }
    setBusy(false);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) {
      setNote("ملف Excel الثنائي ما ينقرأ مباشرة للحين: افتحه في Excel واحفظه CSV، أو انسخ الصفوف والصقها تحت. بنضيف قراءة xlsx المباشرة في مرحلة SaaS الثانية.");
      return;
    }
    const t = await f.text();
    setText(t); runPreview(t);
  };
  const doImport = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const { importLeadsAction } = await import("@/lib/actions/lead-import");
      const r: any = await importLeadsAction(text, preview.mapping);
      setNote(r.message); if (r.ok) setPreview(null);
    } catch { setNote("تعثر الاستيراد. جرّب مرة ثانية، وما انستورد شيء مكرر أو ممنوع."); }
    setBusy(false);
  };

  if (!open) return (
    <Button type="button" variant="outline" onClick={() => setOpen(true)}>
      <Upload className="size-4" />استورد عملاء محتملين
    </Button>
  );
  return (
    <div className="w-full space-y-3 rounded-[22px] border border-border bg-card p-4">
      <p className="flex items-center gap-2 text-sm font-bold"><FileSpreadsheet className="size-4" />استيراد عملاء محتملين من ملف</p>
      <p className="text-[13px] text-muted-foreground">
        ارفع CSV أو الصق صفوف من Excel مع سطر العناوين. بتشوف ربط الأعمدة وعدد المكرر والموجود والممنوع قبل ما ينستورد أي شيء.
      </p>
      <input type="file" accept=".csv,.tsv,.txt" aria-label="ملف العملاء المحتملين"
        onChange={(e) => onFile(e.target.files?.[0])} className="block min-h-11 text-sm" />
      <Textarea value={text} rows={5} dir="auto" placeholder={"الاسم,البريد,الجوال\nعميل مثال,info@example.com,05xxxxxxxx"}
        onChange={(e) => setText(e.target.value)} aria-label="الصق بيانات العملاء المحتملين" />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={busy || !text.trim()} onClick={() => runPreview(text)}>
          {busy ? "يفحص..." : "عاين وافحص قبل الاستيراد"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إغلاق</Button>
      </div>
      {note && <p role="status" className="rounded-[10px] border border-border bg-muted/40 p-3 text-sm">{note}</p>}
      {preview && (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            {LEAD_FIELDS.map((f) => (
              <label key={f.key} className="text-[13px] font-bold">
                عمود {f.label}
                <select value={preview.mapping[f.key] ?? ""} aria-label={`عمود ${f.label}`}
                  onChange={(e) => {
                    const mapping = { ...preview.mapping, [f.key]: e.target.value === "" ? undefined : Number(e.target.value) };
                    runPreview(text, mapping);
                  }}
                  className="mt-1 block min-h-11 w-full rounded-[10px] border border-input bg-background px-2 text-sm font-normal">
                  <option value="">ما فيه</option>
                  {preview.headers.map((h, i) => <option key={i} value={i}>{h || `عمود ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
          </div>
          <p className="text-sm font-bold">{preview.summary}</p>
          {preview.sample.length > 0 && (
            <ul className="space-y-1 text-[13px] text-muted-foreground">
              {preview.sample.map((r, i) => <li key={i}>مثال: {r.name || "—"} · {r.email || "بدون بريد"} · {r.city || ""}</li>)}
            </ul>
          )}
          {preview.errors.length > 0 && (
            <ul className="list-disc space-y-1 ps-5 text-[13px] text-amber-800 dark:text-amber-300">
              {preview.errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
          <Button type="button" disabled={busy} onClick={doImport}>استورد الجاهز بس</Button>
        </div>
      )}
    </div>
  );
}
