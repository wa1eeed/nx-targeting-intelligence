import { Search } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/logout-button";
import { MobileNav } from "@/components/mobile-nav";
import { getSession } from "@/lib/auth";

export async function Topbar() {
  const session = await getSession();
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border/70 px-4 md:px-6 glass">
      <div className="flex items-center gap-2 md:hidden">
        <MobileNav />
        <span className="text-sm font-bold tracking-tight">NX Targeting</span>
      </div>
      <form action="/search" className="flex-1 max-w-md mx-2 hidden sm:block">
        <div className="group relative w-full">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none transition-colors group-focus-within:text-primary" />
          <input
            name="q"
            placeholder="ابحث عن شركة أو فرصة…"
            className="w-full h-10 rounded-xl border border-border/70 bg-background/60 pr-10 pl-3 text-sm transition-colors placeholder:text-muted-foreground/70 focus:outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
          />
        </div>
      </form>
      <div className="flex items-center gap-2.5">
        {session ? (
          <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-emerald-500" />{session.email}
          </span>
        ) : null}
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
