"use client";
import { useState } from "react";
import { HelpCircle } from "lucide-react";

/** Contextual «وش هذا؟» hint: tap to reveal one plain sentence, no hover-only. */
export function WhatIsThis({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex align-middle">
      <button type="button" aria-label="وش هذا؟" aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <HelpCircle className="size-4" />
      </button>
      {open && (
        <span role="tooltip" className="absolute start-0 top-full z-30 mt-1 w-64 rounded-[10px] border border-border bg-popover p-3 text-[13px] font-normal leading-relaxed text-popover-foreground shadow-md">
          {text}
        </span>
      )}
    </span>
  );
}
