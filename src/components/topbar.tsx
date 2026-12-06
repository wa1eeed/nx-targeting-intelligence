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
      <div className="flex-1" />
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
