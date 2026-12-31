import { NxLogo } from "@/components/nx-logo";
import { IsalesWordmark } from "@/components/isales-wordmark";
import { AccountMenu } from "@/components/account-menu";
import { CommandTrigger, MobileSearchButton } from "@/components/command-trigger";
import { NotificationBell } from "@/components/notification-bell";
import { getSession } from "@/lib/auth";
import { getNotifications } from "@/lib/services/notifications";

/** Topbar (owner verdict 2026-12-29): search, notifications, and one
 *  account menu — email, appearance and logout live inside it. */
export async function Topbar() {
  const session = await getSession();
  const notifications = session ? await getNotifications().catch(() => ({ groups: [], total: 0 })) : { groups: [], total: 0 };
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-card px-4 sm:px-6">
      <div className="flex items-center gap-2 md:hidden">
        <NxLogo className="h-8 w-auto" />
        <IsalesWordmark className="hidden text-[17px] min-[420px]:inline-flex" />
        <IsalesWordmark iconOnly className="text-[17px] min-[420px]:hidden" />
      </div>
      <CommandTrigger />
      <div className="flex items-center gap-1 sm:gap-1.5">
        <MobileSearchButton />
        {session ? <NotificationBell groups={notifications.groups} total={notifications.total} /> : null}
        {session ? <AccountMenu email={session.email} /> : null}
      </div>
    </header>
  );
}
