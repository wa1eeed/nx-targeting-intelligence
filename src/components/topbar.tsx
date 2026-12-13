import { Radar } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/logout-button";
import { CommandTrigger, MobileSearchButton } from "@/components/command-trigger";
import { getSession } from "@/lib/auth";

export async function Topbar() {
  const session = await getSession();
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border/70 px-4 md:px-6 glass">
      <div className="flex items-center gap-2 md:hidden">
        <span className="flex size-8 items-center justify-center rounded-lg grad-bg text-white shadow-card ring-1 ring-white/10">
          <Radar className="size-4" />
        </span>
        <span className="text-sm font-bold tracking-tight">NX Targeting</span>
      </div>
      <CommandTrigger />
      <div className="flex items-center gap-2.5">
        {session ? (
          <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-emerald-500" />{session.email}
          </span>
        ) : null}
        <MobileSearchButton />
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
