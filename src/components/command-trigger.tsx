"use client";
import { Search } from "lucide-react";

/** Topbar button that opens the ⌘K command palette. */
export function CommandTrigger() {
  const open = () => window.dispatchEvent(new Event("nx:open-command"));
  return (
    <button
      type="button"
      onClick={open}
      aria-label="بحث سريع"
      className="group relative mx-2 hidden h-10 max-w-md flex-1 items-center gap-2 rounded-[10px] border border-transparent bg-muted ps-10 pe-2.5 text-sm text-muted-foreground transition-colors hover:border-input hover:text-foreground sm:flex"
    >
      <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none transition-colors group-hover:text-primary" />
      <span className="flex-1 text-right">ابحث بالاسم أو البريد أو الجوال…</span>
      <kbd className="inline-flex items-center gap-0.5 rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs font-mono text-muted-foreground shrink-0">
        ⌘K
      </kbd>
    </button>
  );
}

/** Mobile-only search icon (phones hide the full ⌘K bar). Opens the same palette,
 *  which searches names, emails and phone numbers across companies, opportunities,
 *  campaigns and messages. */
export function MobileSearchButton() {
  const open = () => window.dispatchEvent(new Event("nx:open-command"));
  return (
    <button
      type="button"
      onClick={open}
      aria-label="بحث"
      className="flex size-11 items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:hidden"
    >
      <Search className="size-4" />
    </button>
  );
}
