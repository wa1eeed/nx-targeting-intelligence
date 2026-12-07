import { Search } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/logout-button";
import { MobileNav } from "@/components/mobile-nav";
import { getSession } from "@/lib/auth";

export async function Topbar() {
  const session = await getSession();
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-background/80 px-4 md:px-5 glass">
      <div className="flex items-center gap-2 md:hidden">
        <MobileNav />
        <span className="text-sm font-bold">NX Targeting</span>
      </div>
      <form action="/search" className="flex-1 max-w-md mx-2 hidden sm:block">
        <div className="relative w-full">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <input
            name="q"
            placeholder="ابحث عن شركة أو فرصة…"
            className="w-full h-9 rounded-lg border border-border bg-background pr-9 pl-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </form>
      <div className="flex items-center gap-2">
        {session ? (
          <span className="hidden sm:inline text-xs text-muted-foreground">{session.email}</span>
        ) : null}
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
