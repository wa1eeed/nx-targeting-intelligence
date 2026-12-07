"use client";
import { useRef, useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export type Uploaded = {
  ok: true;
  kind: "image" | "video" | "file";
  url: string;
  key: string;
  filename: string;
  contentType: string;
  size: number;
};

/**
 * Uploads one file to R2 via /api/upload and hands the public URL back.
 * Used by the draft editor to attach media/files without pasting URLs.
 */
export function UploadButton({
  folder = "email",
  accept,
  label = "رفع ملف",
  onUploaded,
}: {
  folder?: "email" | "media";
  accept?: string;
  label?: string;
  onUploaded: (f: Uploaded) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = () => inputRef.current?.click();

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const map: Record<string, string> = {
          r2_not_configured: "التخزين R2 غير مُعدّ بعد (أضف المفاتيح في الإعدادات).",
          too_large: "الملف أكبر من الحد (25MB).",
          unsupported_type: "نوع الملف غير مدعوم.",
          unauthorized: "انتهت الجلسة، أعد تسجيل الدخول.",
          empty_file: "الملف فارغ.",
        };
        setError(map[data.error] || "تعذّر الرفع، حاول مجدداً.");
        return;
      }
      onUploaded(data as Uploaded);
    } catch {
      setError("تعذّر الرفع (شبكة).");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={onChange} />
      <Button type="button" variant="outline" size="sm" onClick={pick} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
        {busy ? "جارٍ الرفع…" : label}
      </Button>
      {error ? <span className="text-[11px] text-destructive">{error}</span> : null}
    </span>
  );
}
