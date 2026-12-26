import { NxLogo } from "@/components/nx-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/logout-button";
import { CommandTrigger, MobileSearchButton } from "@/components/command-trigger";
import { NotificationBell } from "@/components/notification-bell";
import { getSession } from "@/lib/auth";
import { getNotifications } from "@/lib/services/notifications";

export async function Topbar() {
  const session = await getSession();
  const notifications = session ? await getNotifications().catch(() => ({ groups: [], total: 0 })) : { groups: [], total: 0 };
  return (
    <header className="signal-topbar sticky top-0 z-30 flex h-16 items-center justify-between gap-2 px-4 md:px-6">
      <div className="flex items-center gap-2 md:hidden">
<span className="grid h-10 w-14 place-items-center rounded-md bg-white ring-1 ring-border px-1"><NxLogo className="h-7 w-auto" /></span>
        <span className="hidden min-[420px]:inline text-sm font-bold tracking-tight">iSales</span>
      </div>
      <CommandTrigger />
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        {session ? (
          <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-emerald-500" />{session.email}
          </span>
        ) : null}
        <MobileSearchButton />
        {session ? <NotificationBell groups={notifications.groups} total={notifications.total} /> : null}
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
