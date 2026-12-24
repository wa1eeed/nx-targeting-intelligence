"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search, LayoutDashboard, Crosshair, Target, Megaphone, Mail, CalendarClock,
  BarChart3, ListChecks, Settings, Building2, CornerDownLeft, Loader2, Share2, Inbox, FileText, AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Item = { id: string; title: string; subtitle?: string; href: string; group: string; icon: any };

const NAV: Item[] = [
  { id: "n-home", title: "مركز القيادة", href: "/", group: "التنقّل", icon: LayoutDashboard },
  { id: "n-targeting", title: "الشركات", href: "/targeting", group: "التنقّل", icon: Crosshair },
  { id: "n-opps", title: "الفرص", href: "/opportunities", group: "التنقّل", icon: Target },
  { id: "n-campaigns", title: "الحملات", href: "/campaigns", group: "التنقّل", icon: Megaphone },
  { id: "n-messages", title: "المراسلات", href: "/messages", group: "التنقّل", icon: Mail },
  { id: "n-inbox", title: "صندوق الوارد", href: "/inbox", group: "التنقّل", icon: Inbox },
  { id: "n-social", title: "TikTok", href: "/social", group: "التنقّل", icon: Share2 },
  { id: "n-followups", title: "المتابعات والجدولة", href: "/followups", group: "التنقّل", icon: CalendarClock },
  { id: "n-insights", title: "التحليلات والقمع", href: "/insights", group: "التنقّل", icon: BarChart3 },
  { id: "n-tasks", title: "المهام وسجل العمليات", href: "/tasks", group: "التنقّل", icon: ListChecks },
  { id: "n-settings", title: "الإعدادات والمعرفة", href: "/settings", group: "التنقّل", icon: Settings },
];

const GROUP_ICON: Record<string, any> = { الشركات: Building2, الفرص: Target, الحملات: Megaphone, المراسلات: Mail, "صفحات الهبوط": FileText, السوشيال: Share2, المهام: ListChecks, الإعدادات: Settings };

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("nx:open-command", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("nx:open-command", onOpen);
    };
  }, []);

  // Reset on open
  useEffect(() => {
    if (open) {
      setQ("");
      setRemote([]);
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  // Debounced remote search
  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) { setRemote([]); setLoading(false); setFailed(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/command-search?q=${encodeURIComponent(query)}`);
        const d = await res.json().catch(() => null);
        if (!res.ok || !d?.ok) { setRemote([]); setFailed(true); return; }
        setFailed(false);
        const items: Item[] = [
          ...(d.companies || []).map((x: any) => ({ ...x, group: "الشركات", icon: Building2 })),
          ...(d.opportunities || []).map((x: any) => ({ ...x, group: "الفرص", icon: Target })),
          ...(d.campaigns || []).map((x: any) => ({ ...x, group: "الحملات", icon: Megaphone })),
          ...(d.messages || []).map((x: any) => ({ ...x, group: "المراسلات", icon: Mail })),
          ...(d.landingPages || []).map((x: any) => ({ ...x, group: "صفحات الهبوط", icon: FileText })),
          ...(d.socialPosts || []).map((x: any) => ({ ...x, group: "السوشيال", icon: Share2 })),
          ...(d.tasks || []).map((x: any) => ({ ...x, group: "المهام", icon: ListChecks })),
          ...(d.settings || []).map((x: any) => ({ ...x, group: "الإعدادات", icon: Settings })),
        ];
        setRemote(items);
      } catch { setRemote([]); setFailed(true); } finally { setLoading(false); }
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  const nav = q.trim()
    ? NAV.filter((n) => n.title.includes(q.trim()))
    : NAV;
  const items: Item[] = [...nav, ...remote];
  const clampedActive = Math.min(active, Math.max(0, items.length - 1));

  const go = useCallback((item?: Item) => {
    const target = item ?? items[clampedActive];
    if (!target) return;
    setOpen(false);
    router.push(target.href);
  }, [items, clampedActive, router]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(); }
  };

  // Group for rendering, tracking flat index for highlight
  let flatIdx = -1;
  const groups = ["التنقّل", "الشركات", "الفرص", "الحملات", "المراسلات", "صفحات الهبوط", "السوشيال", "المهام", "الإعدادات"];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          onKeyDown={onKeyDown}
          className="fixed left-1/2 top-[12vh] z-50 w-[92vw] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border/70 bg-card shadow-pop focus:outline-none"
        >
          <Dialog.Title className="sr-only">بحث سريع</Dialog.Title>
          <div className="flex items-center gap-2.5 border-b border-border/70 px-4">
            {loading ? <Loader2 className="size-4 text-muted-foreground animate-spin shrink-0" /> : <Search className="size-4 text-muted-foreground shrink-0" />}
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => { setQ(e.target.value); setActive(0); }}
              placeholder="ابحث بالاسم أو البريد أو الجوال — شركة، فرصة، حملة، هبوط، سوشيال، مهمة، إعدادات…"
              className="h-14 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
            />
            <kbd className="hidden sm:inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground shrink-0">ESC</kbd>
          </div>

          <div className="max-h-[56vh] overflow-y-auto p-2">
            {failed && q.trim().length >= 2 ? (
              <div role="alert" className="flex items-center justify-center gap-2 py-10 text-center text-sm font-semibold text-destructive">
                <AlertTriangle className="size-4" />تعذّر البحث الآن — هذا فشل، ليس «لا نتائج». جرّب مجدداً.
              </div>
            ) : items.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {q.trim().length >= 2 ? "لا نتائج مطابقة في نطاق البحث." : "اكتب حرفين على الأقل للبحث."}
              </div>
            ) : (
              groups.map((g) => {
                const gItems = items.filter((it) => it.group === g);
                if (!gItems.length) return null;
                const GIcon = GROUP_ICON[g];
                return (
                  <div key={g} className="mb-1.5">
                    <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                      {GIcon ? <GIcon className="size-3" /> : null}{g}
                    </div>
                    {gItems.map((it) => {
                      flatIdx += 1;
                      const isActive = flatIdx === clampedActive;
                      const Icon = it.icon;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          onMouseEnter={() => setActive(items.indexOf(it))}
                          onClick={() => go(it)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right transition-colors",
                            isActive ? "bg-primary/10 text-primary" : "hover:bg-accent",
                          )}
                        >
                          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", isActive ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>
                            <Icon className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium truncate">{it.title}</span>
                            {it.subtitle ? <span className="block text-[11px] text-muted-foreground truncate">{it.subtitle}</span> : null}
                          </span>
                          {isActive ? <CornerDownLeft className="size-3.5 text-muted-foreground shrink-0" /> : null}
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1"><kbd className="rounded border border-border bg-card px-1 font-mono">↑↓</kbd> تنقّل</span>
              <span className="inline-flex items-center gap-1"><kbd className="rounded border border-border bg-card px-1 font-mono">↵</kbd> فتح</span>
            </span>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
              onClick={() => { setOpen(false); router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search"); }}
            >
              كل النتائج في صفحة البحث
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
