"use client";
import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyField({ value, className }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };
  return (
    <div className={cn("flex items-stretch gap-2", className)}>
      <code dir="ltr" className="flex-1 min-w-0 font-mono text-xs bg-muted rounded-md p-2 break-all leading-relaxed">
        {value}
      </code>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 flex items-center gap-1 rounded-md border border-border px-2.5 text-xs hover:bg-accent transition-colors"
        aria-label="نسخ"
      >
        {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
        {copied ? "نُسخ" : "نسخ"}
      </button>
    </div>
  );
}
