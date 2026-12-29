import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { CommandPalette } from "@/components/command-palette";
import { BottomNav } from "@/components/bottom-nav";
import { Toaster } from "@/components/toaster";
import { readFlash } from "@/lib/flash";
import { getNavBadges } from "@/lib/services/stats";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const flash = readFlash();
  const badges = await getNavBadges().catch(() => ({}) as Record<string, number>);
  return (
    <div className="flex min-h-screen">
      <Sidebar badges={badges} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="page-rhythm mx-auto w-full max-w-[1440px] flex-1 p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:p-6 md:p-8 md:pb-10">{children}</main>
      </div>
      <CommandPalette />
      <BottomNav badges={badges} />
      <Toaster flash={flash} />
    </div>
  );
}
