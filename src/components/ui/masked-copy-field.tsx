"use client";
import { useState } from "react";
import { Copy, Check, Eye, EyeOff } from "lucide-react";

/** Wave 5: secret-bearing value shown masked; reveal/copy are explicit
 *  owner actions with 44px targets. */
export function MaskedCopyField({ value, masked }: { value: string; masked: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };
  return (
    <div className="flex items-stretch gap-2">
      <code dir="ltr" className="min-w-0 flex-1 break-all rounded-md bg-muted p-2 font-mono text-xs leading-relaxed">
        {shown ? value : masked}
      </code>
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-border px-3 text-xs font-semibold hover:bg-accent transition-colors"
        aria-label={shown ? "إخفاء الرابط" : "إظهار الرابط"}
      >
        {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        {shown ? "إخفاء" : "إظهار"}
      </button>
      <button
        type="button"
        onClick={copy}
        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-border px-3 text-xs font-semibold hover:bg-accent transition-colors"
        aria-label="نسخ رابط الموصّل"
      >
        {copied ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}
        {copied ? "نُسخ" : "نسخ"}
      </button>
    </div>
  );
}
