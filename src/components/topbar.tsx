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
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-card px-4 sm:px-6">
      <div className="flex items-center gap-2 md:hidden">
<NxLogo className="h-8 w-auto" />
        <span className="hidden min-[420px]:inline text-sm font-extrabold" dir="ltr">iSales</span>
      </div>
      <CommandTrigger />
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        {session ? (
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[13px] text-muted-foreground" dir="ltr">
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
